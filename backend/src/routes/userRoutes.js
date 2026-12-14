const express = require('express');
const router = express.Router();
const { protectRoutes } = require('../middleware/auth');
const {
  getProfile,
  updateProfile,
  changePassword,
  deleteProfile
} = require('../controllers/userController');

router.get('/profile', protectRoutes, getProfile);
router.put('/profile', protectRoutes, updateProfile);
router.patch('/change-password', protectRoutes, changePassword);
router.delete('/profile', protectRoutes, deleteProfile);

module.exports = router;
