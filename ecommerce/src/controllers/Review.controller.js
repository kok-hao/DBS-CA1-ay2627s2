const model = require('../models/Review.model');
const dbErrors = require('../utils/dbErrors');

// No validation here: the stored procedures check everything and RAISE an
// error with a message, which handleDbError passes on to the frontend.
// memberId always comes from the verified JWT (res.locals.memberId),
// never from req.body, so nobody can act as another member.

module.exports.createReview = (req, res, next) => {
  const data = {
    memberId: res.locals.memberId,
    productId: req.body.productId,
    rating: req.body.rating,
    reviewText: req.body.reviewText,
  };

  const callback = (error, result) => {
    if (error) {
      return dbErrors.handleDbError(error, res);
    }
    res.locals.statusCode = 201;
    res.locals.results = {
      success: true,
      message: 'Review created.',
      reviewId: result.rows[0].pReviewId,
    };
    next();
  };

  model.createReview(data, callback);
};

module.exports.readMyReviews = (req, res, next) => {
  const data = { memberId: res.locals.memberId };

  const callback = (error, result) => {
    if (error) {
      return dbErrors.handleDbError(error, res);
    }
    res.locals.statusCode = 200;
    res.locals.results = { success: true, reviews: result.rows };
    next();
  };

  model.selectByMember(data, callback);
};

module.exports.updateReview = (req, res, next) => {
  const data = {
    memberId: res.locals.memberId,
    reviewId: req.body.reviewId,
    rating: req.body.rating,
    reviewText: req.body.reviewText,
  };

  const callback = (error) => {
    if (error) {
      return dbErrors.handleDbError(error, res);
    }
    res.locals.statusCode = 200;
    res.locals.results = { success: true, message: 'Review updated.' };
    next();
  };

  model.updateReview(data, callback);
};

module.exports.deleteReview = (req, res, next) => {
  const data = {
    memberId: res.locals.memberId,
    reviewId: req.body.reviewId,
  };

  const callback = (error) => {
    if (error) {
      return dbErrors.handleDbError(error, res);
    }
    res.locals.statusCode = 200;
    res.locals.results = { success: true, message: 'Review and its comments deleted.' };
    next();
  };

  model.deleteReview(data, callback);
};

module.exports.sendResponse = (req, res) => {
  return res.status(res.locals.statusCode).json(res.locals.results);
};
