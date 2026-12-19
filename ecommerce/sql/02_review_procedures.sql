-- ============================================
-- 02: REVIEW PROCEDURES / FUNCTIONS
-- create_review, update_review, delete_review  -> PROCEDURES (change data, run with CALL)
-- get_reviews                                  -> FUNCTION  (returns rows, run with SELECT)
-- Run after 01_create_review_comment_tables.sql. Safe to re-run.
--
-- Error codes (the backend maps these to HTTP status codes):
--   invalid_parameter_value (22023) -> 400  bad input (rating, blank text)
--   insufficient_privilege  (42501) -> 403  not allowed (not owner, not purchased)
--   no_data_found           (P0002) -> 404  member / product / review does not exist
--   unique_violation        (23505) -> 409  already reviewed this product
-- ============================================

DROP PROCEDURE IF EXISTS public.create_review(INTEGER, INTEGER, INTEGER, TEXT, INTEGER);
DROP PROCEDURE IF EXISTS public.update_review(INTEGER, INTEGER, INTEGER, TEXT);
DROP PROCEDURE IF EXISTS public.delete_review(INTEGER, INTEGER);
DROP FUNCTION IF EXISTS public.get_reviews(INTEGER);

-- ============================================
-- create_review
-- Example: CALL create_review(2, 5, 4, 'Keeps water cold all day.', NULL);
-- ============================================

CREATE PROCEDURE public.create_review(
    p_member_id INTEGER,
    p_product_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT,
    OUT p_review_id INTEGER
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- 1. Member and product must exist
    IF p_product_id IS NULL THEN
        RAISE EXCEPTION 'Please choose a product to review.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.member WHERE id = p_member_id) THEN
        RAISE EXCEPTION 'Member % does not exist.', p_member_id
            USING ERRCODE = 'no_data_found';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.product WHERE id = p_product_id) THEN
        RAISE EXCEPTION 'Product % does not exist.', p_product_id
            USING ERRCODE = 'no_data_found';
    END IF;

    -- 2. Input checks
    IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION 'Please give a rating from 1 to 5 stars.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF p_review_text IS NULL OR LENGTH(TRIM(p_review_text)) = 0 THEN
        RAISE EXCEPTION 'Review text cannot be empty.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    -- 3. Business rule: must have bought the product in a COMPLETED order
    IF NOT EXISTS (
        SELECT 1
        FROM public.sale_order so
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) THEN
        RAISE EXCEPTION 'You can only review products from a completed order.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- 4. One review per member per product
    IF EXISTS (
        SELECT 1 FROM public.review
        WHERE member_id = p_member_id AND product_id = p_product_id
    ) THEN
        RAISE EXCEPTION 'You have already reviewed this product. Update your existing review instead.'
            USING ERRCODE = 'unique_violation';
    END IF;

    INSERT INTO public.review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating, TRIM(p_review_text))
    RETURNING id INTO p_review_id;

EXCEPTION
    -- Backstop: if two requests slip past step 4 at the same time,
    -- the UNIQUE constraint still blocks the second one.
    WHEN unique_violation THEN
        RAISE EXCEPTION 'You have already reviewed this product. Update your existing review instead.'
            USING ERRCODE = 'unique_violation';
END;
$$;

-- ============================================
-- update_review
-- Example: CALL update_review(2, 1, 5, 'Even better after a month.');
-- ============================================

CREATE PROCEDURE public.update_review(
    p_member_id INTEGER,
    p_review_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_owner_id INTEGER;
BEGIN
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'No review selected.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    SELECT member_id INTO v_owner_id
    FROM public.review
    WHERE id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review % does not exist.', p_review_id
            USING ERRCODE = 'no_data_found';
    END IF;

    -- IS DISTINCT FROM (not <>) so a NULL member id is rejected too:
    -- "owner <> NULL" is NULL, which IF treats as false and would skip this check.
    IF v_owner_id IS DISTINCT FROM p_member_id THEN
        RAISE EXCEPTION 'You can only update your own reviews.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION 'Please give a rating from 1 to 5 stars.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF p_review_text IS NULL OR LENGTH(TRIM(p_review_text)) = 0 THEN
        RAISE EXCEPTION 'Review text cannot be empty.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    UPDATE public.review
    SET rating = p_rating,
        review_text = TRIM(p_review_text),
        updated_at = NOW()
    WHERE id = p_review_id;
END;
$$;

-- ============================================
-- delete_review
-- Comments are removed by ON DELETE CASCADE on comment.review_id.
-- Example: CALL delete_review(2, 1);
-- ============================================

CREATE PROCEDURE public.delete_review(
    p_member_id INTEGER,
    p_review_id INTEGER
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_owner_id INTEGER;
    v_comment_count INTEGER;
BEGIN
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'No review selected.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    SELECT member_id INTO v_owner_id
    FROM public.review
    WHERE id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review % does not exist.', p_review_id
            USING ERRCODE = 'no_data_found';
    END IF;

    -- IS DISTINCT FROM so a NULL member id is rejected (see update_review)
    IF v_owner_id IS DISTINCT FROM p_member_id THEN
        RAISE EXCEPTION 'You can only delete your own reviews.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT COUNT(*) INTO v_comment_count
    FROM public.comment
    WHERE review_id = p_review_id;

    DELETE FROM public.review WHERE id = p_review_id;

    -- Shows in pgAdmin's Messages tab
    RAISE NOTICE 'Deleted review % and % comment(s).', p_review_id, v_comment_count;
END;
$$;

-- ============================================
-- get_reviews: all reviews written by one member, newest first
-- Example: SELECT * FROM get_reviews(2);
-- ============================================

CREATE FUNCTION public.get_reviews(p_member_id INTEGER)
RETURNS TABLE (
    review_id INTEGER,
    product_id INTEGER,
    product_name CHARACTER VARYING,
    rating INTEGER,
    review_text TEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    comment_count BIGINT
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.member WHERE id = p_member_id) THEN
        RAISE EXCEPTION 'Member % does not exist.', p_member_id
            USING ERRCODE = 'no_data_found';
    END IF;

    -- Columns are prefixed (r., p., c.) so they don't clash
    -- with the output column names above.
    RETURN QUERY
    SELECT r.id,
           r.product_id,
           p.name,
           r.rating,
           r.review_text,
           r.created_at,
           r.updated_at,
           COUNT(c.id) FILTER (WHERE c.is_deleted = FALSE)
    FROM public.review r
    JOIN public.product p ON p.id = r.product_id
    LEFT JOIN public.comment c ON c.review_id = r.id
    WHERE r.member_id = p_member_id
    GROUP BY r.id, p.name
    ORDER BY r.updated_at DESC;
END;
$$;
