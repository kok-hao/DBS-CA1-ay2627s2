// Product.model.js
// SQL only.

const pool = require('./db');

module.exports.selectAll = (callback) => {
  const SQLSTATEMENT = `
    SELECT *
    FROM public.product
    ORDER BY id
  `;

  pool.query(SQLSTATEMENT, [], callback);
};

module.exports.selectById = (data, callback) => {
  const SQLSTATEMENT = `
    SELECT *
    FROM public.product
    WHERE id = $1
  `;

  const VALUES = [data.id];

  pool.query(SQLSTATEMENT, VALUES, callback);
};

module.exports.selectReviewsByProduct = (data, callback) => {
  const SQLSTATEMENT = `
    SELECT
      r.id,
      r.rating,
      r.review_text,
      r.updated_at,
      m.username AS member_username
    FROM public.review r
    JOIN public.member m ON r.member_id = m.id
    WHERE r.product_id = $1
    ORDER BY r.updated_at DESC
  `;

  const VALUES = [data.productId];

  pool.query(SQLSTATEMENT, VALUES, callback);
};
