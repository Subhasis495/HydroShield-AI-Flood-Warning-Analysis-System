const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { JWT_SECRET } = require('../config/env');

/**
 * Middleware to protect authenticated routes using JWT.
 * Accepts either `Authorization: Bearer <token>` or custom `token` header.
 */
const protectRoutes = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : null;

    const token = bearerToken || req.headers.token || req.headers.tokens;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized - No Token Provided'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId).select(
      '-password -otpHash -otpExpiresAt -refreshTokenHash'
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.warn(`[authMiddleware] JWT verification failed: ${error.message}`);
    return res.status(401).json({
      success: false,
      message: 'Unauthorized - Invalid or expired token'
    });
  }
};

module.exports = { protectRoutes };
