-- ============================================
-- 04: SALE ORDER SUMMARY (admin dashboard)
-- get_sale_order_summary -> FUNCTION (returns rows, run with SELECT)
-- Joins member, sale_order, sale_order_item and product.
-- Run any time after the 5 original tables exist. Safe to re-run.
--
-- Everything is optional, so filters, grouping and sorting can be combined:
--   p_start_date, p_end_date  order date range (inclusive, whole days)
--   p_gender                  'M' or 'F'
--   p_product_type            e.g. 'Sports Bottle'
--   p_age_group               'Under 18' | '18-24' | '25-34' | '35-44' | '45-54' | '55+'
--   p_status                  'COMPLETED' | 'PACKING' | 'CANCELLED'
--   p_group_by                'none'         one row per order line (detail)
--                             'all'          one row summarising everything
--                             'product' | 'product_type' | 'age_group' | 'gender'
--                             | 'member' | 'month'   one row per group
--   p_sort_by                 'order_date' | 'total_amount' | 'quantity' |
--                             'customer_name' (the group name when grouped) |
--                             'status' (detail only) | 'order_count' (grouped only)
--   p_sort_dir                'asc' | 'desc'
--
-- Empty strings are treated the same as NULL (= no filter).
--
-- Error code (the backend maps it to HTTP 400):
--   invalid_parameter_value (22023) -> bad filter / group / sort value
-- ============================================

DROP FUNCTION IF EXISTS public.get_sale_order_summary(DATE, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);

-- ============================================
-- Examples:
--   Detail, newest first:
--     SELECT * FROM get_sale_order_summary();
--   Completed orders by female members, highest amount first:
--     SELECT * FROM get_sale_order_summary(NULL, NULL, 'F', NULL, NULL, 'COMPLETED', 'none', 'total_amount', 'desc');
--   Top-selling products in Feb-Mar 2025:
--     SELECT * FROM get_sale_order_summary('2025-02-01', '2025-03-31', NULL, NULL, NULL, NULL, 'product', 'quantity', 'desc');
--   Total spending per age group:
--     SELECT * FROM get_sale_order_summary(NULL, NULL, NULL, NULL, NULL, NULL, 'age_group', 'total_amount', 'desc');
--   Overall totals (used by the dashboard's stat cards):
--     SELECT * FROM get_sale_order_summary(NULL, NULL, NULL, NULL, NULL, NULL, 'all');
-- ============================================

CREATE FUNCTION public.get_sale_order_summary(
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL,
    p_gender TEXT DEFAULT NULL,
    p_product_type TEXT DEFAULT NULL,
    p_age_group TEXT DEFAULT NULL,
    p_status TEXT DEFAULT NULL,
    p_group_by TEXT DEFAULT 'none',
    p_sort_by TEXT DEFAULT 'order_date',
    p_sort_dir TEXT DEFAULT 'desc'
)
-- Detail rows and grouped rows share one shape. Columns that do not apply to
-- a row are NULL. When grouped: group_label names the group, quantity and
-- total_amount are totals, order_datetime is the group's latest order.
RETURNS TABLE (
    group_label TEXT,
    order_id INTEGER,
    order_datetime TIMESTAMP WITHOUT TIME ZONE,
    customer_name CHARACTER VARYING,
    gender CHARACTER(1),
    age_group TEXT,
    product_name CHARACTER VARYING,
    product_type CHARACTER VARYING,
    quantity NUMERIC,
    unit_price NUMERIC,
    total_amount NUMERIC,
    status CHARACTER VARYING,
    order_count BIGINT,
    customer_count BIGINT,
    avg_order_value NUMERIC
)
LANGUAGE plpgsql
AS $$
-- Output column names match table column names; a bare name in the query
-- means the table column (everything below is qualified anyway).
#variable_conflict use_column
DECLARE
    -- Clean up the inputs once: trim, treat '' as "no filter", fix the case
    v_gender TEXT := UPPER(NULLIF(TRIM(p_gender), ''));
    v_type TEXT := NULLIF(TRIM(p_product_type), '');
    v_age TEXT := NULLIF(TRIM(p_age_group), '');
    v_status TEXT := UPPER(NULLIF(TRIM(p_status), ''));
    v_group TEXT := LOWER(COALESCE(NULLIF(TRIM(p_group_by), ''), 'none'));
    v_sort TEXT := LOWER(COALESCE(NULLIF(TRIM(p_sort_by), ''), 'order_date'));
    v_dir TEXT := LOWER(COALESCE(NULLIF(TRIM(p_sort_dir), ''), 'desc'));
    v_asc BOOLEAN;
BEGIN
    -- 1. Validation
    IF p_start_date IS NOT NULL AND p_end_date IS NOT NULL AND p_start_date > p_end_date THEN
        RAISE EXCEPTION 'Start date cannot be after end date.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF v_gender IS NOT NULL AND v_gender NOT IN ('M', 'F') THEN
        RAISE EXCEPTION 'Gender must be M or F.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF v_status IS NOT NULL AND v_status NOT IN ('COMPLETED', 'PACKING', 'CANCELLED') THEN
        RAISE EXCEPTION 'Status must be COMPLETED, PACKING or CANCELLED.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF v_age IS NOT NULL AND v_age NOT IN ('Under 18', '18-24', '25-34', '35-44', '45-54', '55+') THEN
        RAISE EXCEPTION 'Age group must be one of: Under 18, 18-24, 25-34, 35-44, 45-54, 55+.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF v_group NOT IN ('none', 'all', 'product', 'product_type', 'age_group', 'gender', 'member', 'month') THEN
        RAISE EXCEPTION 'Group by must be one of: none, all, product, product_type, age_group, gender, member, month.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF v_dir NOT IN ('asc', 'desc') THEN
        RAISE EXCEPTION 'Sort direction must be asc or desc.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;
    v_asc := (v_dir = 'asc');

    IF v_sort NOT IN ('order_date', 'total_amount', 'quantity', 'customer_name', 'status', 'order_count') THEN
        RAISE EXCEPTION 'Sort by must be one of: order_date, total_amount, quantity, customer_name, status, order_count.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    -- Some sort keys only make sense in one mode
    IF v_group = 'none' AND v_sort = 'order_count' THEN
        RAISE EXCEPTION 'You can only sort by number of orders when the results are grouped.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    IF v_group <> 'none' AND v_sort = 'status' THEN
        RAISE EXCEPTION 'You cannot sort by status when the results are grouped.'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    -- 2. Query
    RETURN QUERY
    WITH member_age AS (
        -- Age group is the member's CURRENT age, so a member belongs to
        -- one group no matter when they ordered.
        SELECT m.id,
               m.username,
               m.gender,
               CASE
                   WHEN DATE_PART('year', AGE(CURRENT_DATE, m.dob)) < 18 THEN 'Under 18'
                   WHEN DATE_PART('year', AGE(CURRENT_DATE, m.dob)) < 25 THEN '18-24'
                   WHEN DATE_PART('year', AGE(CURRENT_DATE, m.dob)) < 35 THEN '25-34'
                   WHEN DATE_PART('year', AGE(CURRENT_DATE, m.dob)) < 45 THEN '35-44'
                   WHEN DATE_PART('year', AGE(CURRENT_DATE, m.dob)) < 55 THEN '45-54'
                   ELSE '55+'
               END AS age_group
        FROM public.member m
    ),
    base AS (
        -- One row per order line, already filtered
        SELECT so.id AS order_id,
               soi.id AS item_id,
               so.order_datetime,
               ma.id AS member_id,
               ma.username,
               ma.gender,
               ma.age_group,
               p.name AS product_name,
               p.product_type,
               soi.quantity,
               p.unit_price,
               soi.quantity * p.unit_price AS line_total,
               so.status,
               -- What a row is grouped under (NULL when p_group_by = 'none')
               CASE v_group
                   WHEN 'product' THEN p.name::TEXT
                   WHEN 'product_type' THEN p.product_type::TEXT
                   WHEN 'age_group' THEN ma.age_group
                   WHEN 'gender' THEN CASE ma.gender WHEN 'M' THEN 'Male' WHEN 'F' THEN 'Female' ELSE ma.gender::TEXT END
                   WHEN 'member' THEN ma.username::TEXT
                   WHEN 'month' THEN TO_CHAR(so.order_datetime, 'YYYY-MM')
                   WHEN 'all' THEN 'All orders'
               END AS group_label
        FROM public.sale_order so
        JOIN member_age ma ON ma.id = so.member_id
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        JOIN public.product p ON p.id = soi.product_id
        WHERE (p_start_date IS NULL OR so.order_datetime >= p_start_date)
          -- < end date + 1 day keeps the whole end date, not just midnight
          AND (p_end_date IS NULL OR so.order_datetime < p_end_date + 1)
          AND (v_gender IS NULL OR ma.gender = v_gender)
          AND (v_type IS NULL OR p.product_type = v_type)
          AND (v_age IS NULL OR ma.age_group = v_age)
          AND (v_status IS NULL OR so.status = v_status)
    ),
    grouped AS (
        SELECT b.group_label,
               COUNT(DISTINCT b.order_id) AS order_count,
               COUNT(DISTINCT b.member_id) AS customer_count,
               SUM(b.quantity) AS quantity,
               SUM(b.line_total) AS total_amount,
               MAX(b.order_datetime) AS last_order
        FROM base b
        WHERE v_group <> 'none'
        GROUP BY b.group_label
    ),
    result AS (
        -- Detail rows (only when not grouped) ...
        SELECT NULL::TEXT AS group_label,
               b.order_id,
               b.item_id,
               b.order_datetime,
               b.username AS customer_name,
               b.gender,
               b.age_group,
               b.product_name,
               b.product_type,
               b.quantity,
               b.unit_price,
               b.line_total AS total_amount,
               b.status,
               NULL::BIGINT AS order_count,
               NULL::BIGINT AS customer_count,
               NULL::NUMERIC AS avg_order_value
        FROM base b
        WHERE v_group = 'none'

        UNION ALL

        -- ... or one row per group
        SELECT g.group_label,
               NULL::INTEGER,
               NULL::INTEGER,
               g.last_order,
               NULL::CHARACTER VARYING,
               NULL::CHARACTER(1),
               NULL::TEXT,
               NULL::CHARACTER VARYING,
               NULL::CHARACTER VARYING,
               g.quantity,
               NULL::NUMERIC,
               g.total_amount,
               NULL::CHARACTER VARYING,
               g.order_count,
               g.customer_count,
               ROUND(g.total_amount / g.order_count, 2)
        FROM grouped g
    )
    SELECT r.group_label,
           r.order_id,
           r.order_datetime,
           r.customer_name,
           r.gender,
           r.age_group,
           r.product_name,
           r.product_type,
           r.quantity,
           r.unit_price,
           r.total_amount,
           r.status,
           r.order_count,
           r.customer_count,
           r.avg_order_value
    FROM result r
    -- Only the column named by p_sort_by is non-NULL in its CASE, so only that
    -- sort has an effect. Fixed CASE branches (not built SQL text) mean the
    -- sort value can never inject SQL.
    ORDER BY
        CASE WHEN v_sort = 'order_date' AND v_asc THEN r.order_datetime END ASC,
        CASE WHEN v_sort = 'order_date' AND NOT v_asc THEN r.order_datetime END DESC,
        CASE WHEN v_sort = 'total_amount' AND v_asc THEN r.total_amount END ASC,
        CASE WHEN v_sort = 'total_amount' AND NOT v_asc THEN r.total_amount END DESC,
        CASE WHEN v_sort = 'quantity' AND v_asc THEN r.quantity END ASC,
        CASE WHEN v_sort = 'quantity' AND NOT v_asc THEN r.quantity END DESC,
        CASE WHEN v_sort = 'order_count' AND v_asc THEN r.order_count END ASC,
        CASE WHEN v_sort = 'order_count' AND NOT v_asc THEN r.order_count END DESC,
        CASE WHEN v_sort = 'customer_name' AND v_asc THEN COALESCE(r.customer_name, r.group_label) END ASC,
        CASE WHEN v_sort = 'customer_name' AND NOT v_asc THEN COALESCE(r.customer_name, r.group_label) END DESC,
        CASE WHEN v_sort = 'status' AND v_asc THEN r.status END ASC,
        CASE WHEN v_sort = 'status' AND NOT v_asc THEN r.status END DESC,
        -- Tie-breakers so the order is the same every time
        r.group_label ASC NULLS LAST,
        r.order_id ASC,
        r.item_id ASC;
END;
$$;
