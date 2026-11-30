-- ============================================
-- 01: REVIEW + COMMENT TABLES
-- Run in pgAdmin (Query Tool) on the ecommerce database.
-- Safe to re-run: drops and recreates both tables.
-- ============================================

DROP TABLE IF EXISTS public.comment CASCADE;
DROP TABLE IF EXISTS public.review CASCADE;

-- ============================================
-- REVIEW
-- One review per member per product.
-- "Must have a COMPLETED order for the product" is checked in create_review,
-- because a CHECK constraint cannot look at other tables.
-- ============================================

CREATE TABLE public.review (
    id SERIAL PRIMARY KEY,
    member_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    rating INTEGER NOT NULL,
    review_text TEXT NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT fk_review_member FOREIGN KEY (member_id) REFERENCES public.member(id),
    CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES public.product(id),
    CONSTRAINT uq_review_member_product UNIQUE (member_id, product_id),
    CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT chk_review_text_not_blank CHECK (LENGTH(TRIM(review_text)) > 0)
);

-- ============================================
-- COMMENT
-- parent_comment_id = NULL  -> top-level comment on the review
-- parent_comment_id = <id>  -> reply to another comment (any depth)
-- is_deleted = TRUE         -> soft-deleted: shown as "[deleted]" so the
--                              replies under it are kept (see delete_comment)
-- ============================================

CREATE TABLE public.comment (
    id SERIAL PRIMARY KEY,
    review_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    parent_comment_id INTEGER,
    comment_text TEXT NOT NULL,
    is_deleted BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW() NOT NULL,
    -- Needed so the composite FK below can point at (id, review_id)
    CONSTRAINT uq_comment_id_review UNIQUE (id, review_id),
    -- Deleting a review deletes all of its comments
    CONSTRAINT fk_comment_review FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE,
    CONSTRAINT fk_comment_member FOREIGN KEY (member_id) REFERENCES public.member(id),
    -- A reply must be in the SAME review as its parent.
    -- CASCADE only matters when a whole review is deleted; a single comment
    -- with replies is soft-deleted instead (see delete_comment).
    CONSTRAINT fk_comment_parent FOREIGN KEY (parent_comment_id, review_id)
        REFERENCES public.comment(id, review_id) ON DELETE CASCADE,
    CONSTRAINT chk_comment_not_own_parent CHECK (parent_comment_id <> id),
    CONSTRAINT chk_comment_text_not_blank CHECK (LENGTH(TRIM(comment_text)) > 0)
);

-- ============================================
-- INDEXES (for the lookups the app does most)
-- review(member_id) is already covered by uq_review_member_product.
-- ============================================

CREATE INDEX idx_review_product ON public.review(product_id);
CREATE INDEX idx_comment_review ON public.comment(review_id);
CREATE INDEX idx_comment_parent ON public.comment(parent_comment_id);
