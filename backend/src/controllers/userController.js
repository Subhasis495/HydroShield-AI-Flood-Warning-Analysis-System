const bcrypt = require('bcryptjs');
const { User } = require('../models');
const { sanitizeUser } = require('./authController');
const {
  isCloudinaryConfigured,
  uploadProfileImage,
  deleteProfileImage
} = require('../services/cloudinaryService');

const ALLOWED_LANGUAGES = ['English', 'Bengali', 'Hindi'];

const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select(
      '-password -otpHash -otpExpiresAt -refreshTokenHash'
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.status(200).json({
      success: true,
      user: sanitizeUser(user)
    });
  } catch (error) {
    next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const {
      fullName,
      profileImage,
      phoneNumber,
      state,
      district,
      preferredLocation,
      preferredLanguage,
      notificationPreferences
    } = req.body;

    const updates = {};

    if (fullName !== undefined) {
      const cleanName = String(fullName).trim();
      if (cleanName.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Full name must be at least 2 characters.'
        });
      }
      updates.fullName = cleanName;
    }

    if (profileImage !== undefined) {
      const img = String(profileImage).trim();
      const existingUser = await User.findById(req.user._id).select(
        'profileImage profileImagePublicId'
      );

      if (img === '') {
        if (existingUser?.profileImagePublicId) {
          await deleteProfileImage(existingUser.profileImagePublicId);
        }
        updates.profileImage = '';
        updates.profileImagePublicId = '';
        updates.profileImageCloudinary = {
          public_id: '',
          asset_id: '',
          secure_url: '',
          url: '',
          format: '',
          resource_type: '',
          version: '',
          signature: '',
          original_filename: '',
          created_at: ''
        };
      } else if (img.startsWith('data:image/')) {
        if (img.length > 5 * 1024 * 1024) {
          return res.status(400).json({
            success: false,
            message: 'Profile image is too large. Please upload an image under 3 MB.'
          });
        }

        if (!isCloudinaryConfigured()) {
          return res.status(503).json({
            success: false,
            message: 'Cloudinary image storage is not configured on the server.'
          });
        }

        try {
          const uploaded = await uploadProfileImage(img, { userId: req.user._id });
          updates.profileImage = uploaded.secureUrl;
          updates.profileImagePublicId = uploaded.publicId;
          updates.profileImageCloudinary = uploaded.cloudinaryData;
        } catch (uploadError) {
          console.error('[Profile] Cloudinary upload failed:', uploadError.message);
          return res.status(502).json({
            success: false,
            message: 'Failed to upload profile image to Cloudinary. Please try again.'
          });
        }
      } else if (existingUser?.profileImage && img === existingUser.profileImage) {
        // Unchanged Cloudinary URL already stored on user; keep existing fields intact
      } else {
        return res.status(400).json({
          success: false,
          message: 'Invalid profile image format. Please upload a valid image file.'
        });
      }
    }

    if (phoneNumber !== undefined) {
      updates.phoneNumber = String(phoneNumber).trim().slice(0, 20);
    }

    if (state !== undefined) {
      updates.state = String(state).trim().slice(0, 60) || 'West Bengal';
    }

    if (district !== undefined) {
      updates.district = String(district).trim().slice(0, 80);
    }

    if (preferredLocation !== undefined) {
      updates.preferredLocation = String(preferredLocation).trim().slice(0, 100);
    }

    if (preferredLanguage !== undefined) {
      const lang = String(preferredLanguage).trim();
      updates.preferredLanguage = ALLOWED_LANGUAGES.includes(lang) ? lang : 'English';
    }

    if (notificationPreferences !== undefined && typeof notificationPreferences === 'object') {
      updates.notificationPreferences = {
        emailAlerts: Boolean(notificationPreferences.emailAlerts),
        inAppAlerts: Boolean(notificationPreferences.inAppAlerts)
      };
    }

    // Explicitly never allow role, isEmailVerified, password, or refreshTokenHash updates here
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password -otpHash -otpExpiresAt -refreshTokenHash');

    res.status(200).json({
      success: true,
      user: sanitizeUser(updatedUser),
      message: 'Profile updated successfully.'
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.'
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.'
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(String(currentPassword), user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.'
      });
    }

    user.password = await bcrypt.hash(String(newPassword), 10);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully.'
    });
  } catch (error) {
    next(error);
  }
};

const deleteProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('profileImagePublicId');
    if (user?.profileImagePublicId) {
      await deleteProfileImage(user.profileImagePublicId);
    }
    await User.findByIdAndDelete(req.user._id);
    res.status(200).json({
      success: true,
      message: 'Account deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  deleteProfile
};
