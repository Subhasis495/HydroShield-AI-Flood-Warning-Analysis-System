import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Circle, Popup, Tooltip as LeafletTooltip, useMap } from 'react-leaflet';
import api from '../services/api';
import RiskBadge from '../components/RiskBadge';
import toast from 'react-hot-toast';
import { getMapTileConfig } from '../utils/mapConfig';
import {
  Layers,
  MapPin,
  Search,
  ArrowRight,
  BellRing
} from 'lucide-react';
import { Link } from 'react-router-dom';

// Helper component to center map smoothly when a station is clicked and fix Leaflet container size
function MapController({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    // Invalidate map size so Leaflet fills full dynamic container height
    map.invalidateSize();
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (center) {
      map.flyTo(center, zoom || 8, { duration: 1.2 });
    }
  }, [center, zoom, map]);
  return null;
}

export default function RiskMap() {
  const [markers, setMarkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRiskFilter, setSelectedRiskFilter] = useState('ALL');
  const [activeStation, setActiveStation] = useState(null);
  const [mapCenter, setMapCenter] = useState([24.0, 86.0]);
  const [mapZoom, setMapZoom] = useState(6);
  const [showRiskRegions, setShowRiskRegions] = useState(true);
  const [sendingAlertId, setSendingAlertId] = useState(null);
  const tileConfig = getMapTileConfig();

  const handleDispatchAlert = async (station) => {
    setSendingAlertId(station.location_id);
    try {
      const res = await api.triggerFloodAlert(station.location_id);
      if (res.alert?.dispatched) {
        const count = res.alert.recipients?.length || 1;
        toast.success(`Flood alert email sent via Resend to ${count} registered user(s)!`);
      } else {
        toast.error(res.alert?.reason || res.alert?.error || 'Could not dispatch alert email.');
      }
      await loadRiskMap();
    } catch (err) {
      toast.error(err.message || 'Failed to dispatch flood alert.');
    } finally {
      setSendingAlertId(null);
    }
  };

  const loadRiskMap = async () => {
    setLoading(true);
    try {
      const res = await api.getRiskMap();
      if (res.data) {
        setMarkers(res.data);
        if (res.data.length > 0) {
          setActiveStation(res.data[0]);
        }
      }
    } catch (err) {
      console.warn('Failed to load risk map markers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRiskMap();
  }, []);

  const getMarkerColor = (risk) => {
    switch (risk) {
      case 'CRITICAL': return '#ef4444';
      case 'HIGH': return '#f97316';
      case 'MODERATE': return '#f59e0b';
      default: return '#10b981';
    }
  };

  const filteredMarkers = markers.filter((m) => {
    const matchesSearch =
      m.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.river_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.state?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.district?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesFilter =
      selectedRiskFilter === 'ALL' || m.risk_level === selectedRiskFilter;

    return matchesSearch && matchesFilter;
  });

  const handleSelectStation = (station) => {
    setActiveStation(station);
    setMapCenter([station.latitude, station.longitude]);
    setMapZoom(9);
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto h-[calc(100vh-100px)] flex flex-col pb-4">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800/80 shrink-0">
        <div>
          <div className="flex items-center space-x-2.5">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Layers className="h-5 w-5 sm:h-6 sm:w-6 text-cyan-400" /> Basin Flood Risk Geospatial Map
            </h2>
            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800/60">
              {markers.length} Stations Active
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Near-real-time spatial visualization combining CWC gauge stages and Open-Meteo GloFAS river discharge.
          </p>
        </div>

        {/* Legend pills + Risk Region Toggle */}
        <div className="flex items-center flex-wrap gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowRiskRegions(!showRiskRegions)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
              showRiskRegions
                ? 'bg-red-500/15 text-red-300 border-red-500/40'
                : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            Risk Regions: {showRiskRegions ? 'ON' : 'OFF'}
          </button>

          <div className="flex items-center space-x-2 text-xs bg-slate-900/90 px-3 py-1.5 rounded-lg border border-slate-800 shadow-sm">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Low</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Mod</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> High</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-ping" /> Critical</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Station Selector Sidebar + Leaflet Map */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-4 min-h-0">
        {/* Left Side: Station Filter Panel */}
        <div className="lg:col-span-1 glass-card p-4 rounded-xl border border-slate-800/80 flex flex-col min-h-0 space-y-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search station, basin, state..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
            />
          </div>

          {/* Risk Level Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px]">
            {['ALL', 'CRITICAL', 'HIGH', 'MODERATE', 'LOW'].map((risk) => (
              <button
                key={risk}
                onClick={() => setSelectedRiskFilter(risk)}
                className={`px-2 py-0.5 rounded font-semibold transition shrink-0 ${
                  selectedRiskFilter === risk
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {risk}
              </button>
            ))}
          </div>

          {/* Stations List */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[160px]">
            {filteredMarkers.length > 0 ? (
              filteredMarkers.map((st) => {
                const isSelected = activeStation?.location_id === st.location_id;
                return (
                  <div
                    key={st.location_id}
                    onClick={() => handleSelectStation(st)}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition space-y-1.5 ${
                      isSelected
                        ? 'bg-cyan-500/10 border-cyan-500/50 text-cyan-300 shadow-sm shadow-cyan-950'
                        : 'bg-slate-950/60 border-slate-800/80 text-slate-300 hover:bg-slate-800/50 hover:text-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <div className="font-bold text-xs text-white flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                          <span className="truncate">{st.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 pl-5">
                          {st.river_name || 'Catchment'} • {st.state}
                        </div>
                      </div>
                      <RiskBadge level={st.risk_level || 'LOW'} size="sm" showIcon={false} />
                    </div>

                    <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-800/60 text-slate-400">
                      <span>Discharge: <strong className="text-cyan-300">{st.discharge ? `${Math.round(st.discharge)} m³/s` : '7,030 m³/s'}</strong></span>
                      <span>Prob: <strong className="text-purple-300">{(st.flood_probability * 100).toFixed(0)}%</strong></span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">
                No stations match the search query.
              </div>
            )}
          </div>

          {/* Quick Deep Dive Link */}
          {activeStation && (
            <div className="pt-2 border-t border-slate-800/80">
              <Link
                to={`/locations/${activeStation.location_id}`}
                className="w-full py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition shadow-sm"
              >
                <span>Inspect {activeStation.name.split(' ')[0]} Telemetry</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Right Side: Leaflet Interactive Basin Map */}
        <div className="lg:col-span-3 rounded-xl border border-slate-800/80 overflow-hidden relative shadow-2xl h-full min-h-[450px]">
          <MapContainer
            center={mapCenter}
            zoom={mapZoom}
            style={{ height: '100%', minHeight: '450px', width: '100%' }}
            scrollWheelZoom={true}
          >
            <MapController center={mapCenter} zoom={mapZoom} />

            {/* Dynamic Map Tiles: Custom/Mapbox/MapTiler/Stadia key or default CartoDB */}
            <TileLayer
              attribution={tileConfig.attribution}
              url={tileConfig.url}
            />

            {/* Flood Risk Regions (Circles around stations in MODERATE / HIGH / CRITICAL risk) */}
            {showRiskRegions &&
              filteredMarkers.map((station) => {
                const color = getMarkerColor(station.risk_level);
                const radiusMeters =
                  station.risk_radius_m ||
                  (station.risk_level === 'CRITICAL'
                    ? 28000
                    : station.risk_level === 'HIGH'
                    ? 18000
                    : station.risk_level === 'MODERATE'
                    ? 10000
                    : 0);

                if (!radiusMeters) return null;

                return (
                  <Circle
                    key={`region-${station.location_id}`}
                    center={[station.latitude, station.longitude]}
                    radius={radiusMeters}
                    pathOptions={{
                      color,
                      fillColor: color,
                      fillOpacity: station.risk_level === 'CRITICAL' ? 0.25 : station.risk_level === 'HIGH' ? 0.18 : 0.12,
                      weight: 1.5,
                      dashArray: '6 4'
                    }}
                  >
                    <LeafletTooltip sticky>
                      <span className="text-xs font-semibold">
                        {station.name}: {station.risk_level} Flood Risk Region ({Math.round(radiusMeters / 1000)} km radius)
                      </span>
                    </LeafletTooltip>
                  </Circle>
                );
              })}

            {filteredMarkers.map((station) => {
              const color = getMarkerColor(station.risk_level);
              const isSelected = activeStation?.location_id === station.location_id;
              return (
                <CircleMarker
                  key={station.location_id}
                  center={[station.latitude, station.longitude]}
                  radius={station.risk_level === 'CRITICAL' ? 16 : isSelected ? 14 : 10}
                  eventHandlers={{
                    click: () => setActiveStation(station)
                  }}
                  pathOptions={{
                    color: isSelected ? '#38bdf8' : color,
                    fillColor: color,
                    fillOpacity: 0.8,
                    weight: isSelected ? 3 : 2
                  }}
                >
                  <Popup>
                    <div className="p-2 space-y-2.5 text-xs min-w-[210px]">
                      <div className="border-b border-slate-700/80 pb-2">
                        <span className="font-bold text-sm text-cyan-400 block">{station.name}</span>
                        <span className="text-[11px] text-slate-400">
                          {station.river_name || 'Ganga'} Basin • {station.district}, {station.state}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800">
                          <span className="text-slate-400 block text-[10px]">Discharge:</span>
                          <span className="font-bold text-cyan-300 text-xs">
                            {station.discharge != null ? `${Number(station.discharge).toLocaleString()} m³/s` : 'N/A'}
                          </span>
                        </div>
                        <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800">
                          <span className="text-slate-400 block text-[10px]">
                            Water Stage {station.is_demo_stage ? '(Demo)' : ''}:
                          </span>
                          <span className="font-bold text-white text-xs">
                            {station.water_level != null ? `${Number(station.water_level).toFixed(2)}m` : '--'}
                          </span>
                        </div>
                        <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800">
                          <span className="text-slate-400 block text-[10px]">Danger Level:</span>
                          <span className="font-bold text-red-400 text-xs">{station.danger_level ?? 49.6}m</span>
                        </div>
                        <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800">
                          <span className="text-slate-400 block text-[10px]">6h Flood Risk:</span>
                          <span className="font-bold text-xs" style={{ color }}>{station.risk_level}</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-700/80 flex items-center justify-between text-[10px] text-slate-400">
                        <span>Prob: <strong className="text-white">{(station.flood_probability * 100).toFixed(1)}%</strong></span>
                        <span className="font-mono text-cyan-300">
                          {station.risk_radius_m ? `${Math.round(station.risk_radius_m / 1000)}km Zone` : 'Safe Zone'}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1.5 mt-2">
                        <button
                          type="button"
                          onClick={() => handleDispatchAlert(station)}
                          disabled={sendingAlertId === station.location_id}
                          className="w-full py-1.5 px-2 bg-red-600/90 hover:bg-red-500 text-white rounded font-semibold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-50"
                        >
                          <BellRing className="h-3 w-3" />
                          <span>
                            {sendingAlertId === station.location_id ? 'Sending Alert...' : 'Send Flood Alert Email'}
                          </span>
                        </button>

                        <Link
                          to={`/locations/${station.location_id}`}
                          className="w-full py-1.5 px-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded font-semibold text-[11px] text-center block transition shadow-sm"
                        >
                          Open Station Deep Dive →
                        </Link>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}
