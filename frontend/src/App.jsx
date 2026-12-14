import React, { useContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import AppLayout from './layouts/AppLayout';
import Dashboard from './pages/Dashboard';
import RiskMap from './pages/RiskMap';
import LocationDetails from './pages/LocationDetails';
import HistoricalAnalytics from './pages/HistoricalAnalytics';
import LiveWeather from './pages/LiveWeather';
import DataSources from './pages/DataSources';
import SystemStatus from './pages/SystemStatus';
import LoginPage from './pages/LoginPage';
import ProfilePage from './pages/ProfilePage';

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen bg-[#070d19] flex flex-col items-center justify-center gap-4 text-slate-300">
      <img src="/logo.png" alt="HydroShield AI" className="h-24 w-auto object-contain animate-pulse" />
      <div className="h-6 w-6 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
      <p className="text-xs text-slate-400 font-mono">Verifying session...</p>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { authUser, authLoading } = useContext(AuthContext);
  if (authLoading) return <AuthLoadingScreen />;
  if (!authUser) return <Navigate to="/Sign-Up" replace />;
  return children;
}

function GuestOnlyRoute({ children }) {
  const { authUser, authLoading } = useContext(AuthContext);
  if (authLoading) return <AuthLoadingScreen />;
  if (authUser) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/Sign-Up"
          element={
            <GuestOnlyRoute>
              <LoginPage initialMode="Sign Up" />
            </GuestOnlyRoute>
          }
        />
        <Route path="/signup" element={<Navigate to="/Sign-Up" replace />} />
        <Route
          path="/login"
          element={
            <GuestOnlyRoute>
              <LoginPage initialMode="Login" />
            </GuestOnlyRoute>
          }
        />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="weather" element={<LiveWeather />} />
          <Route path="map" element={<RiskMap />} />
          <Route path="locations" element={<LocationDetails />} />
          <Route path="locations/:locationId" element={<LocationDetails />} />
          <Route path="analytics" element={<HistoricalAnalytics />} />
          <Route path="data-sources" element={<DataSources />} />
          <Route path="system-status" element={<SystemStatus />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/Sign-Up" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
