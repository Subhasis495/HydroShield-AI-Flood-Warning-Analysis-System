const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Resend } = require('resend');
const { User } = require('../models');
const {
  JWT_SECRET,
  JWT_EXPIRES_IN,
  NODE_ENV,
  RESEND_API_KEY,
  ALERT_FROM_EMAIL
} = require('../config/env');

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_SECONDS = 60;
const REFRESH_EXPIRES_IN = '7d';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

const sanitizeUser = (user) => ({
  _id: user._id,
  fullName: user.fullName,
  email: user.email,
  isEmailVerified: user.isEmailVerified,
  role: user.role,
  profileImage: user.profileImage || '',
  profileImagePublicId: user.profileImagePublicId || '',
  profileImageCloudinary: user.profileImageCloudinary || null,
  phoneNumber: user.phoneNumber || '',
  state: user.state || 'West Bengal',
  district: user.district || '',
  preferredLocation: user.preferredLocation || '',
  preferredLanguage: user.preferredLanguage || 'English',
  notificationPreferences: user.notificationPreferences || {
    emailAlerts: true,
    inAppAlerts: true
  },
  lastLogin: user.lastLogin,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt
});

const generateAccessToken = (userId, role) =>
  jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN || '1d' });

const generateRefreshToken = (userId) =>
  jwt.sign({ userId, type: 'refresh' }, JWT_SECRET, { expiresIn: REFRESH_EXPIRES_IN });

const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

const parseCookies = (req) => {
  const header = req.headers?.cookie;
  const cookies = {};
  if (!header) return cookies;
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      cookies[key] = decodeURIComponent(val);
    }
  });
  return cookies;
};

const setRefreshCookie = (res, refreshToken) => {
  res.cookie('hs_refresh_token', refreshToken, {
    httpOnly: true,
    sameSite: NODE_ENV === 'production' ? 'none' : 'lax',
    secure: NODE_ENV === 'production',
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    path: '/api/auth'
  });
};

const clearRefreshCookie = (res) => {
  res.clearCookie('hs_refresh_token', {
    httpOnly: true,
    sameSite: NODE_ENV === 'production' ? 'none' : 'lax',
    secure: NODE_ENV === 'production',
    path: '/api/auth'
  });
};

const issueSessionTokens = async (user, res) => {
  const accessToken = generateAccessToken(user._id, user.role);
  const refreshToken = generateRefreshToken(user._id);
  user.refreshTokenHash = hashToken(refreshToken);
  user.lastLogin = new Date();
  await user.save();
  setRefreshCookie(res, refreshToken);
  return { accessToken, refreshToken };
};

const sendVerificationOtpEmail = async (email, fullName, otp) => {
  if (!resend) {
    throw new Error('Email verification service (RESEND_API_KEY) is not configured.');
  }

  const fromAddress = ALERT_FROM_EMAIL || 'alerts@hydroshield.ai';
  const { error } = await resend.emails.send({
    from: `HydroShield AI <${fromAddress}>`,
    to: [email],
    subject: 'HydroShield AI — Verify Your Email Address',
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #0b1324; color: #e2e8f0; border: 1px solid #1e293b; border-radius: 12px; padding: 28px;">
        <h2 style="margin: 0 0 8px; color: #38bdf8;">HydroShield AI</h2>
        <p style="margin: 0 0 18px; font-size: 13px; color: #94a3b8;">AI-Powered Flood Prediction &amp; Emergency Response System</p>
        <p style="font-size: 14px; line-height: 1.6;">Hello <strong>${fullName || 'Operator'}</strong>,</p>
        <p style="font-size: 14px; line-height: 1.6;">Use the 6-digit verification code below to activate your HydroShield AI account. This code expires in <strong>10 minutes</strong>.</p>
        <div style="margin: 22px 0; padding: 16px; background: #070d19; border: 1px solid #0ea5e9; border-radius: 8px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 8px; color: #38bdf8;">
          ${otp}
        </div>
        <p style="font-size: 12px; color: #64748b; margin: 0;">If you did not request this verification code, you can safely ignore this email.</p>
      </div>
    `
  });

  if (error) {
    throw new Error(error.message || 'Failed to send verification email via Resend.');
  }
};

const signup = async (req, res, next) => {
  try {
    const { fullName, email, password, state, district } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, and password are required.'
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing && existing.isEmailVerified) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.'
      });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

    if (existing) {
      existing.fullName = String(fullName).trim();
      existing.password = hashedPassword;
      if (state) existing.state = String(state).trim();
      if (district) existing.district = String(district).trim();
      existing.otpHash = otpHash;
      existing.otpExpiresAt = otpExpiresAt;
      existing.lastOtpSentAt = new Date();
      await existing.save();
    } else {
      await User.create({
        fullName: String(fullName).trim(),
        email: normalizedEmail,
        password: hashedPassword,
        state: state ? String(state).trim() : 'West Bengal',
        district: district ? String(district).trim() : '',
        isEmailVerified: false,
        role: 'user',
        otpHash,
        otpExpiresAt,
        lastOtpSentAt: new Date()
      });
    }

    if (process.env.NODE_ENV !== 'test') {
      await sendVerificationOtpEmail(normalizedEmail, fullName, otp);
    }

    return res.status(201).json({
      success: true,
      requiresOtp: true,
      message: 'Verification code sent to your email.'
    });
  } catch (error) {
    next(error);
  }
};

const verifySignupOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Email and verification code are required.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No pending registration found for this email.'
      });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: 'Account is already verified. Please log in.'
      });
    }

    if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please request a new code.'
      });
    }

    const isMatch = await bcrypt.compare(String(otp).trim(), user.otpHash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification code.'
      });
    }

    user.isEmailVerified = true;
    user.otpHash = null;
    user.otpExpiresAt = null;
    const { accessToken } = await issueSessionTokens(user, res);

    return res.status(200).json({
      success: true,
      token: accessToken,
      userData: sanitizeUser(user),
      message: 'Email verified and account activated.'
    });
  } catch (error) {
    next(error);
  }
};

const resendSignupOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No pending registration found for this email.'
      });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: 'Account is already verified.'
      });
    }

    if (user.lastOtpSentAt) {
      const elapsedSec = Math.floor((Date.now() - user.lastOtpSentAt.getTime()) / 1000);
      if (elapsedSec < RESEND_COOLDOWN_SECONDS) {
        const remainingSeconds = RESEND_COOLDOWN_SECONDS - elapsedSec;
        return res.status(429).json({
          success: false,
          remainingSeconds,
          message: `Please wait ${remainingSeconds}s before requesting another code.`
        });
      }
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    user.otpHash = await bcrypt.hash(otp, 10);
    user.otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
    user.lastOtpSentAt = new Date();
    await user.save();

    if (process.env.NODE_ENV !== 'test') {
      await sendVerificationOtpEmail(normalizedEmail, user.fullName, otp);
    }

    return res.status(200).json({
      success: true,
      message: 'A new verification code has been sent to your email.'
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const isPasswordValid = await bcrypt.compare(String(password), user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    if (!user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        requiresOtp: true,
        message: 'Please verify your email address before logging in.'
      });
    }

    const { accessToken } = await issueSessionTokens(user, res);

    return res.status(200).json({
      success: true,
      token: accessToken,
      userData: sanitizeUser(user),
      message: 'Logged in successfully.'
    });
  } catch (error) {
    next(error);
  }
};

const refreshSession = async (req, res, next) => {
  try {
    const cookies = parseCookies(req);
    const refreshToken = cookies.hs_refresh_token || req.body?.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'No refresh token provided.'
      });
    }

    const decoded = jwt.verify(refreshToken, JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user || !user.refreshTokenHash || user.refreshTokenHash !== hashToken(refreshToken)) {
      clearRefreshCookie(res);
      return res.status(401).json({
        success: false,
        message: 'Invalid or revoked refresh token.'
      });
    }

    const { accessToken } = await issueSessionTokens(user, res);
    return res.status(200).json({
      success: true,
      token: accessToken,
      userData: sanitizeUser(user)
    });
  } catch (error) {
    clearRefreshCookie(res);
    return res.status(401).json({
      success: false,
      message: 'Refresh token expired or invalid.'
    });
  }
};

const logout = async (req, res, next) => {
  try {
    const cookies = parseCookies(req);
    const refreshToken = cookies.hs_refresh_token;

    if (refreshToken) {
      try {
        const decoded = jwt.verify(refreshToken, JWT_SECRET);
        await User.findByIdAndUpdate(decoded.userId, { $set: { refreshTokenHash: null } });
      } catch {
        // Ignore expired token during logout
      }
    } else if (req.user?._id) {
      await User.findByIdAndUpdate(req.user._id, { $set: { refreshTokenHash: null } });
    }

    clearRefreshCookie(res);
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    });
  } catch (error) {
    next(error);
  }
};

const getMe = (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user)
  });
};

module.exports = {
  signup,
  verifySignupOtp,
  resendSignupOtp,
  login,
  refreshSession,
  logout,
  getMe,
  sanitizeUser
};
