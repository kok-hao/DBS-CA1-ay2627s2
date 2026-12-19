const express = require('express');
const router = express.Router();

const adminController = require('../controllers/Admin.controller');
const jwtMiddleware = require('../middleware/jwtMiddleware');

// ==============================
// ADMIN DASHBOARD ROUTES
// Admin only: verifyToken reads the JWT, verifyAdmin then checks role = 1
// ==============================

// Read Sale Order Summary (filters, grouping and sorting come in the query string)
router.get(
  '/dashboard/salesOrderSummary',
  jwtMiddleware.verifyToken,
  jwtMiddleware.verifyAdmin,
  adminController.readSaleOrderSummary,
  adminController.sendResponse,
);

module.exports = router;
