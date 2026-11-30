const { query } = require("../config/database");

// Each function just calls the matching stored procedure / function.
// Validation lives in the SQL, so there are no checks here.

const createReview = async (memberId, productId, rating, reviewText) => {
  const result = await query(
    "CALL public.create_review($1, $2, $3, $4, NULL)",
    [memberId, productId, rating, reviewText]
  );
  // OUT parameter p_review_id comes back as a row (camelCased by database.js)
  return result.rows[0].pReviewId;
};

const updateReview = async (memberId, reviewId, rating, reviewText) => {
  await query(
    "CALL public.update_review($1, $2, $3, $4)",
    [memberId, reviewId, rating, reviewText]
  );
};

const deleteReview = async (memberId, reviewId) => {
  await query(
    "CALL public.delete_review($1, $2)",
    [memberId, reviewId]
  );
};

const getReviews = async (memberId) => {
  const result = await query(
    "SELECT * FROM public.get_reviews($1)",
    [memberId]
  );
  return result.rows;
};

module.exports = { createReview, updateReview, deleteReview, getReviews };
