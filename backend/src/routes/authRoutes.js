const express = require('express');
const router = express.Router();
const { protectRoutes } = require('../middleware/auth');
const {
  signup,
  verifySignupOtp,
  resendSignupOtp,
  login,
  refreshSession,
  logout,
  getMe
} = require('../controllers/authController');

router.post('/register', signup);
router.post('/signup', signup);
router.post('/verify-signup-otp', verifySignupOtp);
router.post('/resend-signup-otp', resendSignupOtp);
router.post('/login', login);
router.post('/refresh', refreshSession);
router.post('/logout', logout);
router.get('/me', protectRoutes, getMe);
router.get('/check', protectRoutes, getMe);

module.exports = router;
