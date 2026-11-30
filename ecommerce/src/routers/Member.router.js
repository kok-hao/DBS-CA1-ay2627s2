const express = require('express');
const router = express.Router();

const memberController = require('../controllers/Member.controller');
const jwtMiddleware = require('../middleware/jwtMiddleware');
const bcryptMiddleware = require('../middleware/bcryptMiddleware');

// ==============================
// MEMBER AUTH ROUTES
// ==============================

// Login Existing Member
router.post(
  '/login',
  memberController.login,
  bcryptMiddleware.comparePassword,
  jwtMiddleware.generateToken,
  jwtMiddleware.sendToken,
);

// Register New Member — redirects to login, so no token is issued here
router.post(
  '/register',
  memberController.checkUsernameExists,
  bcryptMiddleware.hashPassword,
  memberController.register,
  memberController.sendResponse,
);

module.exports = router;
