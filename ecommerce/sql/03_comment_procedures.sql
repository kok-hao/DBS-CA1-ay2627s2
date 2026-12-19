-- ============================================
-- 03: COMMENT PROCEDURES / FUNCTIONS
-- create_comment, delete_comment -> PROCEDURES (change data, run with CALL)
-- get_comments                   -> FUNCTION  (returns rows, run with SELECT)
-- Run after 01 and 02. Safe to re-run.
--
-- Same error codes as 02_review_procedures.sql:
--   invalid_parameter_value (22023) -> 400  bad input
--   insufficient_privilege  (42501) -> 403  not allowed
--   no_data_found           (P0002) -> 404  member / review / comment does not exist
-- ============================================

DROP PROCEDURE IF EXISTS public.create_comment(INTEGER, INTEGER, INTEGER, TEXT, INTEGER);
DROP PROCEDURE IF EXISTS public.delete_comment(INTEGER, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.get_comments(INTEGER);

-- ============================================
-- create_comment
-- p_parent_comment_id NULL -> top-level comment on the review
-- p_parent_comment_id <id> -> reply to that comment
-- Examples:
--   CALL create_comment(3, 1, NULL, 'Does it fit in a car cup holder?', NULL);
--   CALL create_comment(2, 1, 1, 'Yes, it fits.', NULL);
-- ============================================

CREATE PROCEDURE public.create_comment(
    p_member_id INTEGER,
    p_review_id INTEGER,
    p_parent_comment_id INTEGER,
    p_comment_text TEXT,
    OUT p_comment_id INTEGER
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_review_author_id INTEGER;
    v_parent RECORD;
BEGIN
    -- 1. Input checks
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'No review selected.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF p_comment_text IS NULL OR LENGTH(TRIM(p_comment_text)) = 0 THEN
        RAISE EXCEPTION 'Comment cannot be empty.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF LENGTH(TRIM(p_comment_text)) > 1000 THEN
        RAISE EXCEPTION 'Comment cannot be longer than 1000 characters.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    -- 2. Member and review must exist
    IF NOT EXISTS (SELECT 1 FROM public.member WHERE id = p_member_id) THEN
        RAISE EXCEPTION 'Member % does not exist.', p_member_id
            USING ERRCODE = 'no_data_found';
    END IF;

    SELECT member_id INTO v_review_author_id
    FROM public.review
    WHERE id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review % does not exist.', p_review_id
            USING ERRCODE = 'no_data_found';
    END IF;

    -- 3a. Top-level comment: anyone except the review author
    IF p_parent_comment_id IS NULL THEN
        IF v_review_author_id = p_member_id THEN
            RAISE EXCEPTION 'You cannot comment on your own review. You can reply to comments from other members instead.'
                USING ERRCODE = 'insufficient_privilege';
        END IF;

    -- 3b. Reply: parent must exist, be on the same review, and not be deleted
    ELSE
        SELECT id, review_id, member_id, is_deleted INTO v_parent
        FROM public.comment
        WHERE id = p_parent_comment_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'The comment you are replying to does not exist.'
                USING ERRCODE = 'no_data_found';
        END IF;

        IF v_parent.review_id <> p_review_id THEN
            RAISE EXCEPTION 'A reply must be on the same review as the comment it replies to.'
                USING ERRCODE = 'invalid_parameter_value';
        END IF;

        IF v_parent.is_deleted THEN
            RAISE EXCEPTION 'You cannot reply to a deleted comment.'
                USING ERRCODE = 'invalid_parameter_value';
        END IF;

        -- The review author may only reply to comments made by OTHER members
        IF v_review_author_id = p_member_id AND v_parent.member_id = p_member_id THEN
            RAISE EXCEPTION 'As the review author, you can only reply to comments from other members.'
                USING ERRCODE = 'insufficient_privilege';
        END IF;
    END IF;

    INSERT INTO public.comment (review_id, member_id, parent_comment_id, comment_text)
    VALUES (p_review_id, p_member_id, p_parent_comment_id, TRIM(p_comment_text))
    RETURNING id INTO p_comment_id;
END;
$$;

-- ============================================
-- get_comments: every comment on one review as a thread.
-- A recursive CTE walks from top-level comments down through their replies.
--   depth     -> 0 = top-level, 1 = reply, 2 = reply to a reply ...
--   sort_path -> array of ids from the top-level comment down to this one;
--                ORDER BY sort_path puts each reply right under its parent.
-- Soft-deleted comments are returned as '[deleted]' with no author, so the
-- replies under them still make sense.
-- Example: SELECT * FROM get_comments(1);
-- ============================================

CREATE FUNCTION public.get_comments(p_review_id INTEGER)
RETURNS TABLE (
    comment_id INTEGER,
    review_id INTEGER,
    parent_comment_id INTEGER,
    member_id INTEGER,
    member_username CHARACTER VARYING,
    comment_text TEXT,
    is_deleted BOOLEAN,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    depth INTEGER,
    sort_path INTEGER[]
)
LANGUAGE plpgsql
AS $$
-- Output column names (review_id, member_id ...) match table column names;
-- this tells PL/pgSQL that a bare name in the query means the table column.
#variable_conflict use_column
BEGIN
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'No review selected.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.review WHERE id = p_review_id) THEN
        RAISE EXCEPTION 'Review % does not exist.', p_review_id
            USING ERRCODE = 'no_data_found';
    END IF;

    RETURN QUERY
    WITH RECURSIVE thread AS (
        -- Anchor: top-level comments of this review
        SELECT c.id,
               c.parent_comment_id,
               0 AS depth,
               ARRAY[c.id] AS sort_path
        FROM public.comment c
        WHERE c.review_id = p_review_id
          AND c.parent_comment_id IS NULL

        UNION ALL

        -- Recursive step: replies to anything already in the thread
        SELECT c.id,
               c.parent_comment_id,
               t.depth + 1,
               t.sort_path || c.id
        FROM public.comment c
        JOIN thread t ON c.parent_comment_id = t.id
    )
    SELECT c.id,
           c.review_id,
           c.parent_comment_id,
           CASE WHEN c.is_deleted THEN NULL ELSE c.member_id END,
           CASE WHEN c.is_deleted THEN NULL ELSE m.username END,
           CASE WHEN c.is_deleted THEN '[deleted]' ELSE c.comment_text END,
           c.is_deleted,
           c.created_at,
           t.depth,
           t.sort_path
    FROM thread t
    JOIN public.comment c ON c.id = t.id
    JOIN public.member m ON m.id = c.member_id
    ORDER BY t.sort_path;
END;
$$;

-- ============================================
-- delete_comment
-- No replies  -> row is deleted. Then any '[deleted]' parents that are left
--                with no replies are cleaned up too.
-- Has replies -> soft delete (is_deleted = TRUE) so the replies stay readable.
-- p_action tells the caller which one happened: 'deleted' or 'hidden'.
-- Example: CALL delete_comment(3, 1, NULL);
-- ============================================

CREATE PROCEDURE public.delete_comment(
    p_member_id INTEGER,
    p_comment_id INTEGER,
    OUT p_action TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_comment RECORD;
    v_parent_id INTEGER;
BEGIN
    IF p_comment_id IS NULL THEN
        RAISE EXCEPTION 'No comment selected.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    SELECT id, member_id, parent_comment_id, is_deleted INTO v_comment
    FROM public.comment
    WHERE id = p_comment_id;

    IF NOT FOUND OR v_comment.is_deleted THEN
        RAISE EXCEPTION 'Comment % does not exist.', p_comment_id
            USING ERRCODE = 'no_data_found';
    END IF;

    -- IS DISTINCT FROM so a NULL member id is rejected (see update_review)
    IF v_comment.member_id IS DISTINCT FROM p_member_id THEN
        RAISE EXCEPTION 'You can only delete your own comments.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF EXISTS (SELECT 1 FROM public.comment WHERE parent_comment_id = p_comment_id) THEN
        -- Has replies: hide it but keep the row so the thread stays intact
        UPDATE public.comment
        SET is_deleted = TRUE
        WHERE id = p_comment_id;

        p_action := 'hidden';
    ELSE
        -- No replies: remove it completely
        DELETE FROM public.comment WHERE id = p_comment_id;
        p_action := 'deleted';

        -- Walk up the thread: a '[deleted]' parent with no replies left
        -- has nothing worth showing any more, so remove it as well.
        v_parent_id := v_comment.parent_comment_id;
        WHILE v_parent_id IS NOT NULL LOOP
            EXIT WHEN NOT EXISTS (
                SELECT 1 FROM public.comment
                WHERE id = v_parent_id AND is_deleted = TRUE
            );
            EXIT WHEN EXISTS (
                SELECT 1 FROM public.comment WHERE parent_comment_id = v_parent_id
            );

            DELETE FROM public.comment
            WHERE id = v_parent_id
            RETURNING parent_comment_id INTO v_parent_id;
        END LOOP;
    END IF;
END;
$$;
