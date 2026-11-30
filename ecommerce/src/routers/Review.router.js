const express = require('express');
const router = express.Router();

const reviewController = require('../controllers/Review.controller');
const jwtMiddleware = require('../middleware/jwtMiddleware');

// ==============================
// REVIEW ROUTES
// ids go in the JSON body, same as the given /api/comment/delete stub
// ==============================

// Create Review
router.post(
  '/create',
  jwtMiddleware.verifyToken,
  reviewController.createReview,
  reviewController.sendResponse,
);

// Read All Reviews Of Logged-In Member
router.get(
  '/retrieve/all',
  jwtMiddleware.verifyToken,
  reviewController.readMyReviews,
  reviewController.sendResponse,
);

// Update Review
router.put(
  '/update',
  jwtMiddleware.verifyToken,
  reviewController.updateReview,
  reviewController.sendResponse,
);

// Delete Review (and its comments)
router.delete(
  '/delete',
  jwtMiddleware.verifyToken,
  reviewController.deleteReview,
  reviewController.sendResponse,
);

module.exports = router;
