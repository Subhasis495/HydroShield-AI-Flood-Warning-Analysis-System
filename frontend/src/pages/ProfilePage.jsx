import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Globe,
  Bell,
  Lock,
  ShieldCheck,
  Camera,
  Trash2,
  Save,
  LogOut,
  Eye,
  EyeOff
} from 'lucide-react';

const INDIAN_STATES = [
  'West Bengal',
  'Bihar',
  'Assam',
  'Odisha',
  'Jharkhand',
  'Uttar Pradesh',
  'Telangana',
  'Andhra Pradesh',
  'Maharashtra',
  'Delhi'
];

const WEST_BENGAL_DISTRICTS = [
  'Paschim Medinipur',
  'Purba Medinipur',
  'Kolkata',
  'Howrah',
  'Hooghly',
  'North 24 Parganas',
  'South 24 Parganas',
  'Murshidabad',
  'Paschim Bardhaman',
  'Purba Bardhaman',
  'Jalpaiguri',
  'Darjeeling',
  'Malda',
  'Nadia'
];

export default function ProfilePage() {
  const { authUser, fetchProfile, updateProfile, changePassword, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [locations, setLocations] = useState([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [profileImage, setProfileImage] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [stateName, setStateName] = useState('West Bengal');
  const [district, setDistrict] = useState('');
  const [preferredLocation, setPreferredLocation] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [inAppAlerts, setInAppAlerts] = useState(true);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => {
    fetchProfile();
    api.getLocations()
      .then((res) => {
        if (res.data) setLocations(res.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!authUser) return;
    setFullName(authUser.fullName || '');
    setProfileImage(authUser.profileImage || '');
    setPhoneNumber(authUser.phoneNumber || '');
    setStateName(authUser.state || 'West Bengal');
    setDistrict(authUser.district || '');
    setPreferredLocation(authUser.preferredLocation || '');
    setPreferredLanguage(authUser.preferredLanguage || 'English');
    setEmailAlerts(authUser.notificationPreferences?.emailAlerts ?? true);
    setInAppAlerts(authUser.notificationPreferences?.inAppAlerts ?? true);
  }, [authUser]);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      toast.error('Image must be under 3 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setProfileImage(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    await updateProfile({
      fullName: fullName.trim(),
      profileImage,
      phoneNumber: phoneNumber.trim(),
      state: stateName,
      district: district.trim(),
      preferredLocation,
      preferredLanguage,
      notificationPreferences: {
        emailAlerts,
        inAppAlerts
      }
    });
    setSavingProfile(false);
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('New passwords do not match.');
      return;
    }

    setSavingPassword(true);
    const res = await changePassword({ currentPassword, newPassword });
    setSavingPassword(false);
    if (res?.success) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/Sign-Up', { replace: true });
  };

  const initials = (fullName || authUser?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <User className="h-6 w-6 text-cyan-400" /> Profile &amp; Preferences
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Manage your HydroShield AI account details, regional flood alert preferences, and security credentials.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 text-xs font-semibold transition self-start sm:self-auto"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>

      {/* Top Identity Banner */}
      <div className="glass-card p-6 rounded-xl border border-slate-800/80 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative group shrink-0">
          {profileImage ? (
            <img
              src={profileImage}
              alt={fullName}
              className="h-24 w-24 rounded-2xl object-cover border-2 border-cyan-500/50 shadow-lg"
            />
          ) : (
            <div className="h-24 w-24 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-600 flex items-center justify-center text-2xl font-bold text-white border-2 border-cyan-400/40 shadow-lg">
              {initials}
            </div>
          )}

          <label
            htmlFor="avatar-upload"
            className="absolute -bottom-2 -right-2 p-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer shadow-md transition"
            title="Upload Profile Picture (max 3 MB)"
          >
            <Camera className="h-3.5 w-3.5" />
            <input
              id="avatar-upload"
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>
          {profileImage && (
            <button
              type="button"
              onClick={() => setProfileImage('')}
              className="absolute -top-2 -right-2 p-1.5 rounded-lg bg-slate-900/90 hover:bg-red-600 text-slate-300 hover:text-white border border-slate-700 shadow-md transition"
              title="Remove Profile Picture"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex-1 text-center sm:text-left space-y-1.5">
          <div className="flex items-center justify-center sm:justify-start flex-wrap gap-2">
            <h3 className="text-xl font-bold text-white">{authUser?.fullName}</h3>
            {authUser?.isEmailVerified ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <ShieldCheck className="h-3.5 w-3.5" /> Email Verified
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                Verification Pending
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
              {authUser?.role || 'user'}
            </span>
          </div>

          <p className="text-xs text-slate-400 flex items-center justify-center sm:justify-start gap-1.5">
            <Mail className="h-3.5 w-3.5 text-slate-500" />
            <span>{authUser?.email}</span>
          </p>

          <div className="flex items-center justify-center sm:justify-start gap-4 text-[11px] text-slate-500 pt-1">
            <span>State: <strong className="text-slate-300">{stateName}</strong></span>
            {authUser?.lastLogin && (
              <span>Last Login: <strong className="text-slate-300">{new Date(authUser.lastLogin).toLocaleString()}</strong></span>
            )}
          </div>
        </div>

        {profileImage && (
          <button
            type="button"
            onClick={() => setProfileImage('')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 border border-slate-700 transition"
          >
            <Trash2 className="h-3.5 w-3.5 text-red-400" />
            <span>Remove Photo</span>
          </button>
        )}
      </div>

      {/* Main Grid: Editable Profile Form + Security Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Personal & Flood Alert Preferences */}
        <form
          onSubmit={handleProfileSave}
          className="lg:col-span-2 glass-card p-6 rounded-xl border border-slate-800/80 space-y-5"
        >
          <h3 className="text-base font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
            <MapPin className="h-4 w-4 text-cyan-400" /> Personal &amp; Regional Alert Settings
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Full Name *</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Phone Number (Optional)</label>
              <div className="relative">
                <Phone className="h-3.5 w-3.5 absolute left-3 top-3 text-slate-500" />
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full pl-9 pr-3 py-2 bg-slate-950/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">State</label>
              <select
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st} className="bg-slate-900">
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">District (for Localized Alerts)</label>
              <input
                type="text"
                list="wb-districts"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="e.g. Paschim Medinipur"
                className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              <datalist id="wb-districts">
                {WEST_BENGAL_DISTRICTS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Preferred Monitoring Station</label>
              <select
                value={preferredLocation}
                onChange={(e) => setPreferredLocation(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="" className="bg-slate-900">Select a station...</option>
                {locations.map((loc) => (
                  <option key={loc.location_id} value={loc.location_id} className="bg-slate-900">
                    {loc.name} ({loc.river_name})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-cyan-400" /> Preferred Language
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="English" className="bg-slate-900">English</option>
                <option value="Bengali" className="bg-slate-900">Bengali (বাংলা)</option>
                <option value="Hindi" className="bg-slate-900">Hindi (हिन्दी)</option>
              </select>
            </div>
          </div>

          {/* Notification Preferences */}
          <div className="pt-3 border-t border-slate-800 space-y-3">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-cyan-400" /> Notification Preferences
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between p-3 rounded-lg bg-slate-950/70 border border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white">Email Flood Alerts</div>
                  <div className="text-[11px] text-slate-400">Receive Resend warnings on high risk</div>
                </div>
                <input
                  type="checkbox"
                  checked={emailAlerts}
                  onChange={(e) => setEmailAlerts(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-lg bg-slate-950/70 border border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white">In-App Banner Alerts</div>
                  <div className="text-[11px] text-slate-400">Show critical advisories on dashboard</div>
                </div>
                <input
                  type="checkbox"
                  checked={inAppAlerts}
                  onChange={(e) => setInAppAlerts(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
              </label>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold shadow-lg transition disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>{savingProfile ? 'Saving Changes...' : 'Save Profile Changes'}</span>
            </button>
          </div>
        </form>

        {/* Right Col: Change Password */}
        <form
          onSubmit={handlePasswordChange}
          className="glass-card p-6 rounded-xl border border-slate-800/80 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Lock className="h-4 w-4 text-cyan-400" /> Change Password
              </h3>
              <button
                type="button"
                onClick={() => setShowPasswords(!showPasswords)}
                className="text-xs text-slate-400 hover:text-cyan-300 flex items-center gap-1"
              >
                {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showPasswords ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Current Password</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">New Password</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={6}
                required
                className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Confirm New Password</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                minLength={6}
                required
                className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-xs font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
