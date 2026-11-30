const reviewModel = require("../models/reviewModel");
const { sendDbError } = require("../utils/dbErrors");

// The member id always comes from the verified JWT (req.user.id),
// never from the request body, so nobody can act as another member.

const createReview = async (req, res) => {
  const { productId, rating, reviewText } = req.body;
  try {
    const reviewId = await reviewModel.createReview(req.user.id, productId, rating, reviewText);
    res.status(201).json({ success: true, message: "Review created.", reviewId });
  } catch (err) {
    sendDbError(res, err);
  }
};

const getReviews = async (req, res) => {
  try {
    const reviews = await reviewModel.getReviews(req.user.id);
    res.json({ success: true, reviews });
  } catch (err) {
    sendDbError(res, err);
  }
};

const updateReview = async (req, res) => {
  const { reviewId, rating, reviewText } = req.body;
  try {
    await reviewModel.updateReview(req.user.id, reviewId, rating, reviewText);
    res.json({ success: true, message: "Review updated." });
  } catch (err) {
    sendDbError(res, err);
  }
};

const deleteReview = async (req, res) => {
  const { reviewId } = req.body;
  try {
    await reviewModel.deleteReview(req.user.id, reviewId);
    res.json({ success: true, message: "Review and its comments deleted." });
  } catch (err) {
    sendDbError(res, err);
  }
};

module.exports = { createReview, getReviews, updateReview, deleteReview };
