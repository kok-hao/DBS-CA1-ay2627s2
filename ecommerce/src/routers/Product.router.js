const express = require('express');
const router = express.Router();

const productController = require('../controllers/Product.controller');
const jwtMiddleware = require('../middleware/jwtMiddleware');

// ==============================
// PRODUCT ROUTES
// ==============================

// Read All Products
router.get(
  '/retrieve/all',
  jwtMiddleware.verifyToken,
  productController.readAllProducts,
  productController.sendResponse,
);

// Read Product By ID (with its reviews)
router.get(
  '/retrieve/:id',
  jwtMiddleware.verifyToken,
  productController.readProductById,
  productController.readReviewsByProduct,
  productController.sendResponse,
);

module.exports = router;
