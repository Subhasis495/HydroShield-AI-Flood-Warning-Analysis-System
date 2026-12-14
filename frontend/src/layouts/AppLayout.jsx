import React, { useState, useEffect, useContext } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import api from '../services/api';
import { AuthContext } from '../../context/AuthContext';
import { AlertTriangle, X } from 'lucide-react';

export default function AppLayout() {
  const { authUser } = useContext(AuthContext);
  const [locations, setLocations] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState('CWC_PATNA_001');
  const [refreshing, setRefreshing] = useState(false);
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [dismissedAlertId, setDismissedAlertId] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const inAppAlertsEnabled = authUser?.notificationPreferences?.inAppAlerts !== false;

  const loadLocations = async () => {
    try {
      const res = await api.getLocations();
      if (res.data && res.data.length > 0) {
        setLocations(res.data);
        if (!selectedLocation) {
          setSelectedLocation(res.data[0].location_id);
        }
      }
    } catch (err) {
      console.warn('Failed to load locations:', err);
    }
  };

  const checkAlerts = async () => {
    if (!inAppAlertsEnabled) {
      setActiveAlerts([]);
      return;
    }
    try {
      const res = await api.getInAppAlerts();
      if (res?.enabled === false) {
        setActiveAlerts([]);
        return;
      }
      setActiveAlerts(Array.isArray(res?.alerts) ? res.alerts : []);
    } catch (err) {
      // quiet fail
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadLocations(), checkAlerts()]);
    setTimeout(() => setRefreshing(false), 800);
  };

  useEffect(() => {
    loadLocations();
  }, []);

  useEffect(() => {
    if (!inAppAlertsEnabled) {
      setActiveAlerts([]);
      return;
    }
    setDismissedAlertId(null);
    checkAlerts();
    const interval = setInterval(checkAlerts, 30000); // Poll alerts every 30s
    return () => clearInterval(interval);
  }, [inAppAlertsEnabled, authUser?.preferredLocation]);

  const primaryAlert = activeAlerts[0] || null;
  const showAlertBanner = Boolean(
    inAppAlertsEnabled && primaryAlert && primaryAlert.id !== dismissedAlertId
  );

  return (
    <div className="min-h-screen bg-[#070d19] text-slate-100 flex flex-col font-sans relative">
      {/* Global Blurred Hydrological Background (all app pages except Login / Sign-Up) */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat blur-[3px] scale-105"
          style={{ backgroundImage: "url('/dashboard-bg.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#050b16]/80 via-[#070d19]/75 to-[#061224]/85" />
      </div>

      <Navbar
        selectedLocation={selectedLocation}
        onSelectLocation={setSelectedLocation}
        locations={locations}
        onRefresh={handleRefresh}
        refreshing={refreshing}
        onToggleMobile={() => setMobileOpen(!mobileOpen)}
      />

      {/* Emergency Alert Banner */}
      {showAlertBanner && (
        <div className="relative z-20 bg-red-950/80 backdrop-blur-md border-b border-red-700/60 px-4 sm:px-6 py-2.5 flex items-center justify-between animate-pulse">
          <div className="flex items-center space-x-3 text-red-200 text-xs sm:text-sm">
            <AlertTriangle className="h-5 w-5 text-red-400 shrink-0" />
            <span>
              <strong>{primaryAlert.risk_level === 'CRITICAL' ? 'CRITICAL FLOOD ADVISORY' : 'HIGH FLOOD ADVISORY'}:</strong>{' '}
              High flood risk ({(primaryAlert.flood_probability * 100).toFixed(1)}%) projected for{' '}
              <button
                type="button"
                onClick={() => setSelectedLocation(primaryAlert.location_id)}
                className="font-semibold text-white underline hover:text-cyan-300 transition cursor-pointer"
              >
                {primaryAlert.name}
              </button>{' '}
              within the next {primaryAlert.horizon_hours || 6} hours.
              {activeAlerts.length > 1 && (
                <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-900/90 text-red-100 border border-red-600/60">
                  +{activeAlerts.length - 1} more station{activeAlerts.length - 1 > 1 ? 's' : ''}
                </span>
              )}
            </span>
          </div>
          <button
            onClick={() => setDismissedAlertId(primaryAlert.id)}
            className="text-red-400 hover:text-white transition p-1 cursor-pointer"
            title="Dismiss alert"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex overflow-hidden">
        <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-transparent">
          <Outlet context={{ selectedLocation, setSelectedLocation, locations, handleRefresh, refreshing }} />
        </main>
      </div>
    </div>
  );
}
