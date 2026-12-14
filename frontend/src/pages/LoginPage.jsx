import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { ArrowLeft, ShieldCheck, Mail, Lock, User, Eye, EyeOff } from 'lucide-react';

const RESEND_COOLDOWN_SECONDS = 60;

const getPasswordStrength = (pass) => {
  if (!pass) return { label: '', color: 'bg-slate-700', textClass: 'text-slate-500', percent: 0 };

  let score = 0;
  if (pass.length >= 6) score += 1;
  if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) score += 1;
  if (/[0-9]/.test(pass)) score += 1;
  if (/[^A-Za-z0-9]/.test(pass)) score += 1;

  if (pass.length < 6) {
    return { label: 'Too Short', color: 'bg-red-500', textClass: 'text-red-400', percent: 15 };
  }
  if (score <= 1) {
    return { label: 'Weak / Low', color: 'bg-red-500', textClass: 'text-red-400', percent: 33 };
  }
  if (score === 2 || score === 3) {
    return { label: 'Medium', color: 'bg-amber-500', textClass: 'text-amber-400', percent: 66 };
  }
  return { label: 'Strong', color: 'bg-emerald-500', textClass: 'text-emerald-400', percent: 100 };
};

const LoginPage = ({ initialMode = 'Sign Up' }) => {
  const navigate = useNavigate();

  const [currState, setCurrState] = useState(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Signup OTP step state
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // UI states
  const [agree, setAgree] = useState(false);
  const [showPolicyModal, setShowPolicyModal] = useState(null); // 'terms' | 'privacy' | null
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const { login, signup, verifySignupOtp, resendSignupOtp } = useContext(AuthContext);

  useEffect(() => {
    setCurrState(initialMode);
    resetSignupFlow();
  }, [initialMode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const resetSignupFlow = () => {
    setOtpStep(false);
    setOtp('');
    setPendingEmail('');
    setResendCooldown(0);
    setConfirmPassword('');
    setAgree(false);
  };

  const switchMode = (targetMode) => {
    setCurrState(targetMode);
    resetSignupFlow();
    navigate(targetMode === 'Sign Up' ? '/Sign-Up' : '/login', { replace: true });
  };

  const onSubmitHandler = async (event) => {
    event.preventDefault();

    if (currState === 'Sign Up') {
      if (otpStep) {
        setSubmitting(true);
        const res = await verifySignupOtp({ email: pendingEmail, otp });
        setSubmitting(false);
        if (res?.success) {
          navigate('/', { replace: true });
        }
        return;
      }

      if (fullName.trim().length < 2) {
        toast.error('Please enter your full name (at least 2 characters).');
        return;
      }

      if (password.length < 6) {
        toast.error('Password must be at least 6 characters long.');
        return;
      }

      if (password !== confirmPassword) {
        toast.error('Passwords do not match.');
        return;
      }

      if (!agree) {
        toast.error('You must agree to the Terms of Use & Privacy Policy.');
        return;
      }

      setSubmitting(true);
      const data = await signup({ fullName, email, password });
      setSubmitting(false);
      if (data?.requiresOtp) {
        setPendingEmail(email);
        setOtp('');
        setOtpStep(true);
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      }
      return;
    }

    // Login flow
    setSubmitting(true);
    const data = await login({ email, password });
    setSubmitting(false);
    if (data?.success) {
      navigate('/', { replace: true });
    } else if (data?.requiresOtp) {
      setCurrState('Sign Up');
      setPendingEmail(email);
      setOtp('');
      setOtpStep(true);
      setAgree(true);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !pendingEmail) return;
    const data = await resendSignupOtp(pendingEmail);
    if (data?.success) {
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } else if (data?.remainingSeconds) {
      setResendCooldown(data.remainingSeconds);
    }
  };

  const passwordsMismatch =
    currState === 'Sign Up' && confirmPassword.length > 0 && password !== confirmPassword;

  return (
    <div className="min-h-screen bg-[#070d19] text-slate-100 flex flex-col justify-center items-center px-4 py-8 relative overflow-hidden">
      {/* Fullscreen Flood Telemetry Background Image with subtle blur & dark overlay */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat blur-[4px] scale-105 pointer-events-none"
        style={{ backgroundImage: "url('/auth-bg.jpg')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#070d19]/80 via-[#070d19]/70 to-[#051425]/85 pointer-events-none" />
      {/* Subtle accent glow */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-5xl flex items-center justify-center lg:justify-between gap-12 max-lg:flex-col relative z-10">
        {/* Left Branding Panel with Larger App Logo */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left max-w-md space-y-5">
          <img
            src="/logo.png"
            alt="HydroShield AI"
            className="h-24 sm:h-32 w-auto object-contain"
          />
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
              <ShieldCheck className="h-3.5 w-3.5" />
              AI-Powered Flood Early Warning System
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {currState === 'Sign Up' ? 'Create Your Account' : 'Welcome Back to HydroShield'}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Monitor near-real-time river discharge, live weather forecasts, West Bengal hydrological telemetry, and 6-hour flood risk alerts from one unified command dashboard.
            </p>
          </div>
        </div>

        {/* Right Auth Card */}
        <form
          onSubmit={onSubmitHandler}
          className="glass-card border border-slate-800 bg-slate-900/80 text-white p-7 sm:p-8 flex flex-col gap-4 rounded-2xl shadow-2xl w-full max-w-md"
        >
          <div className="flex items-center justify-between mb-1">
            <div>
              <h2 className="font-bold text-2xl text-white">
                {otpStep ? 'Verify Email' : currState === 'Sign Up' ? 'Sign Up' : 'Login'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {otpStep
                  ? 'Enter the 6-digit verification code sent to your inbox'
                  : currState === 'Sign Up'
                  ? 'Register to access the HydroShield AI dashboard'
                  : 'Sign in with your verified credentials'}
              </p>
            </div>
            {otpStep && (
              <button
                type="button"
                onClick={() => setOtpStep(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                title="Go Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Signup OTP verification step */}
          {currState === 'Sign Up' && otpStep && (
            <>
              <p className="text-xs text-slate-300">
                Verification code sent via Resend to{' '}
                <span className="font-semibold text-cyan-300">{pendingEmail}</span>
              </p>
              <input
                onChange={(e) => setOtp(e.target.value)}
                value={otp}
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                required
                className="p-3 bg-slate-950/90 border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 tracking-[0.4em] text-center text-lg font-mono text-white"
              />
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendCooldown > 0}
                className={`text-xs text-left font-medium ${
                  resendCooldown > 0
                    ? 'text-slate-500 cursor-not-allowed'
                    : 'text-cyan-400 hover:text-cyan-300 cursor-pointer'
                }`}
              >
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend verification code'}
              </button>
            </>
          )}

          {/* Normal signup/login fields */}
          {!otpStep && currState === 'Sign Up' && (
            <div className="relative">
              <User className="h-4 w-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                onChange={(e) => setFullName(e.target.value)}
                value={fullName}
                type="text"
                className="w-full pl-10 pr-3 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm text-white placeholder-slate-500"
                placeholder="Full Name"
                required
              />
            </div>
          )}

          {!otpStep && (
            <>
              <div className="relative">
                <Mail className="h-4 w-4 absolute left-3.5 top-3.5 text-slate-400" />
                <input
                  onChange={(e) => setEmail(e.target.value)}
                  value={email}
                  type="email"
                  placeholder="Email Address"
                  required
                  className="w-full pl-10 pr-3 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm text-white placeholder-slate-500"
                />
              </div>

              <div className="relative w-full flex items-center">
                <Lock className="h-4 w-4 absolute left-3.5 text-slate-400" />
                <input
                  onChange={(e) => setPassword(e.target.value)}
                  value={password}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  required
                  minLength={6}
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm text-white placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 text-slate-400 hover:text-white cursor-pointer select-none focus:outline-none"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {currState === 'Sign Up' && password && (
                <div className="flex flex-col gap-1 -mt-1 text-xs w-full px-1">
                  <div className="flex justify-between items-center text-[10px] text-slate-400">
                    <span>Password Strength:</span>
                    <span className={`font-semibold ${getPasswordStrength(password).textClass}`}>
                      {getPasswordStrength(password).label}
                    </span>
                  </div>
                  <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${getPasswordStrength(password).color} transition-all duration-300`}
                      style={{ width: `${getPasswordStrength(password).percent}%` }}
                    />
                  </div>
                </div>
              )}

              {currState === 'Sign Up' && (
                <div className="space-y-1">
                  <div className="relative w-full flex items-center">
                    <Lock className="h-4 w-4 absolute left-3.5 text-slate-400" />
                    <input
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      value={confirmPassword}
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Confirm Password"
                      required
                      minLength={6}
                      className={`w-full pl-10 pr-10 py-2.5 bg-slate-950/80 border rounded-xl focus:outline-none focus:ring-2 text-sm text-white placeholder-slate-500 ${
                        passwordsMismatch
                          ? 'border-red-500 focus:ring-red-500'
                          : 'border-slate-700 focus:ring-cyan-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 text-slate-400 hover:text-white cursor-pointer select-none focus:outline-none"
                      aria-label="Toggle confirm password visibility"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passwordsMismatch && (
                    <p className="text-[11px] text-red-400 px-1">Passwords do not match.</p>
                  )}
                </div>
              )}
            </>
          )}

          {!otpStep && currState === 'Sign Up' && (
            <div className="flex items-center gap-2 text-xs text-slate-400 pt-1">
              <input
                type="checkbox"
                id="terms-checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                required
                className="accent-cyan-500"
              />
              <label htmlFor="terms-checkbox" className="cursor-pointer select-none">
                Agree to the{' '}
                <span
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowPolicyModal('terms');
                  }}
                  className="underline text-cyan-400 hover:text-cyan-300"
                >
                  Terms of Use
                </span>{' '}
                &amp;{' '}
                <span
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowPolicyModal('privacy');
                  }}
                  className="underline text-cyan-400 hover:text-cyan-300"
                >
                  Privacy Policy
                </span>
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || passwordsMismatch}
            className="py-3 mt-1 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold text-sm rounded-xl cursor-pointer shadow-lg shadow-cyan-950/50 transition disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : otpStep
              ? 'Verify Email & Enter Dashboard'
              : currState === 'Sign Up'
              ? 'Create Account & Send OTP'
              : 'Login Now'}
          </button>

          {!otpStep && (
            <div className="pt-3 border-t border-slate-800/80 text-xs text-slate-400 text-center">
              {currState === 'Sign Up' ? (
                <p>
                  Already have an account?{' '}
                  <span
                    onClick={() => switchMode('Login')}
                    className="font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Login here
                  </span>
                </p>
              ) : (
                <p>
                  New to HydroShield AI?{' '}
                  <span
                    onClick={() => switchMode('Sign Up')}
                    className="font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Sign Up
                  </span>
                </p>
              )}
            </div>
          )}
        </form>
      </div>

      {/* Terms of Use & Privacy Policy Modals */}
      {showPolicyModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-6 text-slate-300 shadow-2xl flex flex-col max-h-[80vh]">
            <h3 className="text-xl font-bold text-white mb-4">
              {showPolicyModal === 'terms' ? 'Terms of Use' : 'Privacy Policy'}
            </h3>
            <div className="flex-1 overflow-y-auto pr-2 text-sm leading-relaxed space-y-4">
              {showPolicyModal === 'terms' ? (
                <>
                  <p className="font-semibold text-white">1. Acceptance of Terms</p>
                  <p>
                    By creating an account on HydroShield AI, you agree to comply with these Terms of Use for hydrological monitoring and flood decision-support access.
                  </p>
                  <p className="font-semibold text-white">2. User Account</p>
                  <p>
                    You are responsible for keeping your password and session secure and for all activities that occur under your account.
                  </p>
                  <p className="font-semibold text-white">3. Decision-Support Disclaimer</p>
                  <p>
                    HydroShield AI is a near-real-time flood early-warning prototype. Always cross-verify critical alerts with official CWC and disaster-management bulletins.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-white">1. Information We Collect</p>
                  <p>
                    We collect your full name, email address, and optional regional preferences solely for authentication and flood alert notifications.
                  </p>
                  <p className="font-semibold text-white">2. Security and Storage</p>
                  <p>
                    Passwords and verification codes are salted and hashed with bcrypt before database storage. Email verification codes are delivered via Resend.
                  </p>
                  <p className="font-semibold text-white">3. Session Tokens</p>
                  <p>
                    Signed JWT access tokens and HttpOnly refresh cookies keep your session authenticated securely.
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowPolicyModal(null)}
              className="mt-6 w-full py-2.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:opacity-90 text-white rounded-xl font-semibold shadow-md transition cursor-pointer text-center"
            >
              I Understand &amp; Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
