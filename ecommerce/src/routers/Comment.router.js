const express = require('express');
const router = express.Router();

const commentController = require('../controllers/Comment.controller');
const jwtMiddleware = require('../middleware/jwtMiddleware');

// ==============================
// COMMENT ROUTES
// create / delete take ids in the JSON body, as in the starter's TODO stubs
// ==============================

// Create Comment (top-level, or a reply when parentCommentId is given)
router.post(
  '/create',
  jwtMiddleware.verifyToken,
  commentController.createComment,
  commentController.sendResponse,
);

// Read All Comments Of A Review (nested, in thread order)
router.get(
  '/retrieve/:reviewId',
  jwtMiddleware.verifyToken,
  commentController.readCommentsByReview,
  commentController.sendResponse,
);

// Delete Comment
router.delete(
  '/delete',
  jwtMiddleware.verifyToken,
  commentController.deleteComment,
  commentController.sendResponse,
);

module.exports = router;
