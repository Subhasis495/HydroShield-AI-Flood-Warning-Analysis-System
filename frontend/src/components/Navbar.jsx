import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RefreshCw, Menu, LogOut, User, Settings, ChevronDown, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { AuthContext } from '../../context/AuthContext';

export default function Navbar({
  selectedLocation,
  onSelectLocation,
  locations = [],
  onRefresh,
  refreshing,
  onToggleMobile = () => {}
}) {
  const [systemHealth, setSystemHealth] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const { authUser, logout } = useContext(AuthContext);

  useEffect(() => {
    api.getHealth()
      .then(res => setSystemHealth(res.status))
      .catch(() => setSystemHealth('DEGRADED'));
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/Sign-Up', { replace: true });
  };

  const initials = (authUser?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="bg-slate-900/40 backdrop-blur-xl border-b border-white/10 shadow-[0_4px_30px_rgba(0,0,0,0.25)] sticky top-0 z-40 px-4 sm:px-6 py-2 flex items-center justify-between">
      {/* Bigger Brand Logo & Mobile Hamburger */}
      <div className="flex items-center space-x-3">
        <button
          onClick={onToggleMobile}
          className="p-2 -ml-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 lg:hidden focus:outline-none"
          title="Toggle Navigation Menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link to="/" className="flex items-center space-x-3 group shrink-0">
          <img
            src="/logo.png"
            alt="HydroShield AI"
            className="h-14 sm:h-16 w-auto object-contain"
          />
          {/* <span className="hidden xl:inline-block px-2 py-0.5 text-[10px] font-semibold rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800/60">
            Open-Meteo &amp; GloFAS
          </span> */}
        </Link>
      </div>

      {/* Center Location Selector */}
      <div className="hidden md:flex items-center space-x-2 bg-slate-950/70 border border-slate-800 px-3 py-1.5 rounded-xl">
        <span className="text-xs text-slate-400">Station:</span>
        <select
          value={selectedLocation || ''}
          onChange={(e) => onSelectLocation(e.target.value)}
          className="bg-transparent text-xs font-semibold text-cyan-300 focus:outline-none cursor-pointer"
        >
          {locations.map((loc) => (
            <option key={loc.location_id} value={loc.location_id} className="bg-slate-900 text-white">
              {loc.name} ({loc.river_name || 'Catchment'}) • {loc.state}
            </option>
          ))}
        </select>
      </div>

      {/* Right Action Icons, Engine Status & User Avatar Menu */}
      <div className="flex items-center space-x-3">
        <div className="hidden sm:flex items-center space-x-2 px-2.5 py-1 rounded-lg bg-slate-800/60 border border-slate-700/60 text-xs">
          <span className={`h-2 w-2 rounded-full ${systemHealth === 'HEALTHY' ? 'bg-emerald-400' : 'bg-amber-400'} animate-pulse`} />
          <span className="text-slate-300 font-mono text-[11px]">Backend {systemHealth || 'CONNECTING'}</span>
        </div>

        <button
          onClick={onRefresh}
          disabled={refreshing}
          className={`p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition ${refreshing ? 'animate-spin text-cyan-400' : ''}`}
          title="Refresh All Telemetry"
        >
          <RefreshCw className="h-4 w-4" />
        </button>

        {authUser && (
          <div className="relative pl-2 border-l border-slate-800" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center space-x-2.5 p-1 pr-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/70 transition cursor-pointer"
            >
              {authUser.profileImage ? (
                <img
                  src={authUser.profileImage}
                  alt={authUser.fullName}
                  className="h-8 w-8 rounded-lg object-cover border border-cyan-500/40"
                />
              ) : (
                <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-cyan-600 to-blue-600 flex items-center justify-center text-xs font-bold text-white border border-cyan-400/40">
                  {initials}
                </div>
              )}
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-xs font-semibold text-white max-w-[120px] truncate">
                  {authUser.fullName}
                </span>
                <span className="text-[10px] text-cyan-400 font-mono uppercase">
                  {authUser.role || 'user'}
                </span>
              </div>
              <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-slate-900 border border-slate-700/80 rounded-xl shadow-2xl py-2 z-50">
                <div className="px-4 py-2 border-b border-slate-800 space-y-0.5">
                  <div className="text-xs font-bold text-white truncate">{authUser.fullName}</div>
                  <div className="text-[11px] text-slate-400 truncate">{authUser.email}</div>
                  {authUser.isEmailVerified && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-semibold pt-0.5">
                      <ShieldCheck className="h-3 w-3" /> Email Verified
                    </span>
                  )}
                </div>

                <Link
                  to="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center space-x-2.5 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-cyan-300 transition"
                >
                  <User className="h-4 w-4" />
                  <span>Profile</span>
                </Link>

                <Link
                  to="/system-status"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center space-x-2.5 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-cyan-300 transition"
                >
                  <Settings className="h-4 w-4" />
                  <span>Settings &amp; System</span>
                </Link>

                <div className="border-t border-slate-800 mt-1 pt-1">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center space-x-2.5 px-4 py-2 text-xs text-red-400 hover:bg-red-500/10 hover:text-red-300 transition text-left"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
