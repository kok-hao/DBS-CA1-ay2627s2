// Review.model.js
// SQL only. Each function calls the matching stored procedure / function in
// sql/02_review_procedures.sql. Validation lives in the SQL, so none here.

const pool = require('./db');

module.exports.createReview = (data, callback) => {
  // NULL fills the OUT parameter p_review_id, which comes back as a row
  const SQLSTATEMENT = `
    CALL public.create_review($1, $2, $3, $4, NULL)
  `;

  const VALUES = [data.memberId, data.productId, data.rating, data.reviewText];

  pool.query(SQLSTATEMENT, VALUES, callback);
};

module.exports.selectByMember = (data, callback) => {
  const SQLSTATEMENT = `
    SELECT *
    FROM public.get_reviews($1)
  `;

  const VALUES = [data.memberId];

  pool.query(SQLSTATEMENT, VALUES, callback);
};

module.exports.updateReview = (data, callback) => {
  const SQLSTATEMENT = `
    CALL public.update_review($1, $2, $3, $4)
  `;

  const VALUES = [data.memberId, data.reviewId, data.rating, data.reviewText];

  pool.query(SQLSTATEMENT, VALUES, callback);
};

module.exports.deleteReview = (data, callback) => {
  const SQLSTATEMENT = `
    CALL public.delete_review($1, $2)
  `;

  const VALUES = [data.memberId, data.reviewId];

  pool.query(SQLSTATEMENT, VALUES, callback);
};
