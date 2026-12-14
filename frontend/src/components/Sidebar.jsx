import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  MapPin,
  Gauge,
  TrendingUp,
  Database,
  Activity,
  CloudRain,
  User
} from 'lucide-react';

const NAV_ITEMS = [
  { path: '/', label: 'Overview Dashboard', icon: LayoutDashboard },
  { path: '/weather', label: 'Live Weather Forecast', icon: CloudRain },
  { path: '/map', label: 'Basin Risk Map', icon: MapPin },
  { path: '/locations', label: 'Station Telemetry', icon: Gauge },
  { path: '/analytics', label: 'Historical Analytics', icon: TrendingUp },
  { path: '/data-sources', label: 'Data Sources & APIs', icon: Database },
  { path: '/system-status', label: 'System & Ingestion', icon: Activity },
  { path: '/profile', label: 'User Profile', icon: User }
];

export default function Sidebar({ mobileOpen = false, onCloseMobile = () => {} }) {
  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-950/80 z-40 lg:hidden backdrop-blur-sm"
        />
      )}

      <aside
        className={`w-64 bg-slate-900/15 backdrop-blur-md border-r border-white/10 shadow-[4px_0_30px_rgba(0,0,0,0.15)] flex flex-col justify-between p-4 shrink-0 z-50 transition-transform duration-300 ${
          mobileOpen ? 'fixed inset-y-0 left-0' : 'hidden lg:flex'
        }`}
      >
        <div className="space-y-6">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-3">
              Core Modules
            </span>
            <nav className="mt-2 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                        isActive
                          ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Upstream Status Widget */}
          <div className="p-3.5 rounded-xl bg-slate-950/25 backdrop-blur-md border border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                API Ingestion
              </span>
              <span className="text-[10px] text-cyan-400 font-mono">Near-Real-Time</span>
            </div>
            {/* <p className="text-[11px] text-slate-500 leading-relaxed">
              Open-Meteo Weather, GloFAS river-discharge, and CWC gauges polled periodically without lookahead leakage.
            </p> */}
          </div>
        </div>

        {/* Footer info */}
        <div className="pt-4 border-t border-white/10 text-[11px] text-slate-400 space-y-1">
          <div className="flex items-center justify-between">
            <span>HydroShield AI</span>
            <span className="font-mono text-cyan-400/80">v1.2.0</span>
          </div>
          {/* <div>B.Tech CSE Capstone Project</div> */}
        </div>
      </aside>
    </>
  );
}