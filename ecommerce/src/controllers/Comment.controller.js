const model = require('../models/Comment.model');
const dbErrors = require('../utils/dbErrors');

// Same approach as Review.controller.js: no validation here, the stored
// procedures check every rule and RAISE a message that handleDbError passes on.
// memberId always comes from the verified JWT, never from req.body.

module.exports.createComment = (req, res, next) => {
  const data = {
    memberId: res.locals.memberId,
    reviewId: req.body.reviewId,
    // Missing -> NULL -> top-level comment; otherwise a reply to that comment
    parentCommentId: req.body.parentCommentId ?? null,
    commentText: req.body.commentText,
  };

  const callback = (error, result) => {
    if (error) {
      return dbErrors.handleDbError(error, res);
    }
    res.locals.statusCode = 201;
    res.locals.results = {
      success: true,
      message: data.parentCommentId ? 'Reply posted.' : 'Comment posted.',
      commentId: result.rows[0].pCommentId,
    };
    next();
  };

  model.createComment(data, callback);
};

module.exports.readCommentsByReview = (req, res, next) => {
  const data = { reviewId: req.params.reviewId };

  const callback = (error, result) => {
    if (error) {
      return dbErrors.handleDbError(error, res);
    }
    res.locals.statusCode = 200;
    res.locals.results = { success: true, comments: result.rows };
    next();
  };

  model.selectByReview(data, callback);
};

module.exports.deleteComment = (req, res, next) => {
  const data = {
    memberId: res.locals.memberId,
    commentId: req.body.commentId,
  };

  const callback = (error, result) => {
    if (error) {
      return dbErrors.handleDbError(error, res);
    }
    // delete_comment tells us whether the row was removed or soft-deleted
    const action = result.rows[0].pAction;
    res.locals.statusCode = 200;
    res.locals.results = {
      success: true,
      action,
      message:
        action === 'hidden'
          ? 'Comment deleted. It shows as [deleted] because other members replied to it.'
          : 'Comment deleted.',
    };
    next();
  };

  model.deleteComment(data, callback);
};

module.exports.sendResponse = (req, res) => {
  return res.status(res.locals.statusCode).json(res.locals.results);
};
