const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    password: {
      type: String,
      required: true,
      minlength: 6
    },
    isEmailVerified: {
      type: Boolean,
      default: false
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user'
    },
    refreshTokenHash: {
      type: String,
      default: null
    },
    lastLogin: {
      type: Date,
      default: null
    },
    otpHash: {
      type: String,
      default: null
    },
    otpExpiresAt: {
      type: Date,
      default: null
    },
    lastOtpSentAt: {
      type: Date,
      default: null
    },
    // Profile fields
    profileImage: {
      type: String,
      default: ''
    },
    profileImagePublicId: {
      type: String,
      default: ''
    },
    profileImageCloudinary: {
      public_id: { type: String, default: '' },
      asset_id: { type: String, default: '' },
      secure_url: { type: String, default: '' },
      url: { type: String, default: '' },
      format: { type: String, default: '' },
      resource_type: { type: String, default: '' },
      version: { type: String, default: '' },
      signature: { type: String, default: '' },
      original_filename: { type: String, default: '' },
      created_at: { type: String, default: '' }
    },
    phoneNumber: {
      type: String,
      default: '',
      trim: true,
      maxlength: 20
    },
    state: {
      type: String,
      default: 'West Bengal',
      trim: true,
      maxlength: 60
    },
    district: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80
    },
    preferredLocation: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    preferredLanguage: {
      type: String,
      default: 'English',
      trim: true,
      maxlength: 40
    },
    notificationPreferences: {
      emailAlerts: { type: Boolean, default: true },
      inAppAlerts: { type: Boolean, default: true }
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('User', userSchema);
