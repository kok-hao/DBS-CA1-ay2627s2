const model = require('../models/Product.model');

module.exports.readAllProducts = (req, res, next) => {
  const callback = (error, result) => {
    if (error) {
      console.log(error);
      return res.status(500).json({ success: false, message: 'Server error.' });
    }
    res.locals.statusCode = 200;
    res.locals.results = { success: true, products: result.rows };
    next();
  };

  model.selectAll(callback);
};

module.exports.readProductById = (req, res, next) => {
  const data = { id: req.params.id };

  const callback = (error, result) => {
    if (error) {
      console.log(error);
      return res.status(500).json({ success: false, message: 'Server error.' });
    }
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    res.locals.statusCode = 200;
    res.locals.results = { success: true, product: result.rows[0] };
    next();
  };

  model.selectById(data, callback);
};

// Runs after readProductById and adds the product's reviews to the same response
module.exports.readReviewsByProduct = (req, res, next) => {
  const data = { productId: req.params.id };

  const callback = (error, result) => {
    if (error) {
      console.log(error);
      return res.status(500).json({ success: false, message: 'Server error.' });
    }
    res.locals.results.reviews = result.rows;
    next();
  };

  model.selectReviewsByProduct(data, callback);
};

module.exports.sendResponse = (req, res) => {
  return res.status(res.locals.statusCode).json(res.locals.results);
};
