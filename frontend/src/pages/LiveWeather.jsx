import React, { useEffect, useState, useRef } from 'react';
import api from '../services/api';
import { CardSkeleton, ChartSkeleton } from '../components/LoadingSkeleton';
import {
  CloudRain,
  Search,
  Navigation,
  MapPin,
  Thermometer,
  Droplets,
  Wind,
  Gauge,
  Eye,
  Sun,
  Sunrise,
  Sunset,
  AlertTriangle,
  RefreshCw,
  Clock,
  Cloud
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';

const QUICK_CITIES = [
  'Kolkata',
  'Medinipur',
  'Patna',
  'Guwahati',
  'Mumbai',
  'New Delhi',
  'Bengaluru',
  'Chennai'
];

export default function LiveWeather() {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [locationMode, setLocationMode] = useState('DETECTING'); // DETECTING | GPS | SEARCH | DEFAULT
  const [unit, setUnit] = useState('C'); // C | F
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchBoxRef = useRef(null);

  const loadForecast = async (query, mode = 'SEARCH') => {
    setLoading(true);
    setError(null);
    setLocationMode(mode);
    try {
      const res = await api.getLiveWeatherForecast(query, 3);
      if (res.success && res.data) {
        setWeather(res.data);
        setSelectedDayIndex(0);
      } else {
        setError(res.message || 'Unable to load weather forecast.');
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch live weather forecast.');
    } finally {
      setLoading(false);
    }
  };

  const detectDeviceLocation = () => {
    if (!navigator.geolocation) {
      loadForecast('22.42,87.32', 'DEFAULT');
      return;
    }

    setLocationMode('DETECTING');
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(4)},${pos.coords.longitude.toFixed(4)}`;
        loadForecast(coords, 'GPS');
      },
      () => {
        // Fallback to configured default coordinates if permission denied or unavailable
        loadForecast('22.42,87.32', 'DEFAULT');
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }
    );
  };

  // Detect live device location on initial mount
  useEffect(() => {
    detectDeviceLocation();
  }, []);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced city autocomplete via WeatherAPI search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.searchWeatherCities(trimmed);
        setSuggestions(res.results || []);
        setShowDropdown(true);
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectCity = (city) => {
    const label = `${city.name}, ${city.country}`;
    setSearchQuery(label);
    setShowDropdown(false);
    loadForecast(`${city.lat},${city.lon}`, 'SEARCH');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setShowDropdown(false);
    loadForecast(trimmed, 'SEARCH');
  };

  const formatTemp = (c, f) => {
    if (unit === 'F' && f != null) return `${Math.round(f)}°F`;
    if (c != null) return `${Math.round(c)}°C`;
    return '--';
  };

  const locationInfo = weather?.location;
  const current = weather?.current;
  const forecastDays = weather?.forecast || [];
  const activeDay = forecastDays[selectedDayIndex] || forecastDays[0];
  const alerts = weather?.alerts || [];

  const hourlyChartData = (activeDay?.hour || []).map((h) => ({
    time: h.time ? h.time.split(' ')[1] : '',
    temp: unit === 'F' ? h.temp_f : h.temp_c,
    rain: h.precip_mm ?? 0,
    chanceOfRain: h.chance_of_rain ?? 0
  }));

  const modeBadge = {
    DETECTING: { label: 'Detecting Device Location...', cls: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30' },
    GPS: { label: 'Live Device GPS', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' },
    SEARCH: { label: 'Selected City', cls: 'bg-sky-500/10 text-sky-400 border-sky-500/30' },
    DEFAULT: { label: 'Default Coordinates (22.42, 87.32)', cls: 'bg-amber-500/10 text-amber-300 border-amber-500/30' }
  }[locationMode];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <CloudRain className="h-6 w-6 text-cyan-400" /> Interactive Live Weather Forecasting
            </h2>
            <span className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${modeBadge.cls}`}>
              {modeBadge.label}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time meteorological conditions, hourly precipitation forecasts, and 3-day outlook powered by WeatherAPI.com.
          </p>
        </div>

        {/* Temperature Unit Toggle + GPS Button */}
        <div className="flex items-center gap-2.5 self-start lg:self-auto">
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setUnit('C')}
              className={`px-2.5 py-1 rounded-md font-semibold transition ${
                unit === 'C' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              °C
            </button>
            <button
              type="button"
              onClick={() => setUnit('F')}
              className={`px-2.5 py-1 rounded-md font-semibold transition ${
                unit === 'F' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              °F
            </button>
          </div>

          <button
            type="button"
            onClick={detectDeviceLocation}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition shadow-sm disabled:opacity-50"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>Detect My Location</span>
          </button>
        </div>
      </div>

      {/* City Search Bar & Quick Cities */}
      <div className="glass-card p-4 rounded-xl border border-slate-800/80 space-y-3 relative z-30">
        <form onSubmit={handleSearchSubmit} className="relative" ref={searchBoxRef}>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
                placeholder="Search any city worldwide (e.g., Kolkata, London, Tokyo, New York, Medinipur)..."
                className="w-full bg-slate-950/90 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
              />
              {searching && (
                <RefreshCw className="h-4 w-4 absolute right-3.5 top-3 text-cyan-400 animate-spin" />
              )}
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-xs font-semibold transition shrink-0"
            >
              Search City
            </button>
          </div>

          {/* Autocomplete Dropdown */}
          {showDropdown && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-50 max-h-64 overflow-y-auto">
              {suggestions.map((city) => (
                <button
                  key={`${city.id || city.url}-${city.lat}-${city.lon}`}
                  type="button"
                  onClick={() => handleSelectCity(city)}
                  className="w-full px-4 py-2.5 text-left hover:bg-slate-800/80 flex items-center justify-between border-b border-slate-800/60 last:border-b-0 transition"
                >
                  <div className="flex items-center gap-2.5">
                    <MapPin className="h-4 w-4 text-cyan-400 shrink-0" />
                    <div>
                      <span className="text-sm font-semibold text-white">{city.name}</span>
                      <span className="text-xs text-slate-400 ml-2">
                        {[city.region, city.country].filter(Boolean).join(', ')}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    {Number(city.lat).toFixed(2)}, {Number(city.lon).toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Quick City Pills */}
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="text-slate-500 font-medium">Quick Cities:</span>
          {QUICK_CITIES.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => {
                setSearchQuery(city);
                setShowDropdown(false);
                loadForecast(city, 'SEARCH');
              }}
              className="px-2.5 py-1 rounded-md bg-slate-950/80 hover:bg-cyan-500/15 text-slate-300 hover:text-cyan-300 border border-slate-800 hover:border-cyan-500/40 transition text-[11px]"
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-700/60 text-red-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={detectDeviceLocation}
            className="px-3 py-1.5 rounded-lg bg-red-900/70 hover:bg-red-800 text-white font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Weather Alerts (if any) */}
      {alerts.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-950/50 border border-amber-600/50 space-y-2">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
            <AlertTriangle className="h-4 w-4" /> Active Weather Advisories ({alerts.length})
          </div>
          {alerts.slice(0, 2).map((alert, idx) => (
            <div key={idx} className="text-xs text-amber-100/90">
              <strong>{alert.headline || alert.event}:</strong> {alert.desc?.slice(0, 220)}
            </div>
          ))}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !weather ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
          <ChartSkeleton />
        </div>
      ) : weather && current && locationInfo ? (
        <>
          {/* Current Weather Hero + Metric Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Hero Card */}
            <div className="glass-card p-6 rounded-xl border border-cyan-500/20 flex flex-col justify-between space-y-4 relative overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-cyan-400 text-xs font-semibold">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{[locationInfo.region, locationInfo.country].filter(Boolean).join(', ')}</span>
                  </div>
                  <h3 className="text-2xl font-bold text-white mt-0.5">{locationInfo.name}</h3>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono mt-1">
                    <span>{locationInfo.lat}°N, {locationInfo.lon}°E</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {locationInfo.localtime}
                    </span>
                  </div>
                </div>
                {current.condition?.icon && (
                  <img
                    src={`https:${current.condition.icon}`}
                    alt={current.condition.text}
                    className="h-16 w-16 object-contain"
                  />
                )}
              </div>

              <div className="flex items-end justify-between pt-2 border-t border-slate-800/80">
                <div>
                  <span className="text-5xl font-extrabold text-white tracking-tight">
                    {formatTemp(current.temp_c, current.temp_f)}
                  </span>
                  <div className="text-sm text-cyan-300 font-medium mt-1">
                    {current.condition?.text}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-400 space-y-1">
                  <div>Feels like: <strong className="text-slate-200">{formatTemp(current.feelslike_c, current.feelslike_f)}</strong></div>
                  <div>Last updated: <span className="font-mono text-slate-300">{current.last_updated?.split(' ')[1]}</span></div>
                </div>
              </div>
            </div>

            {/* 6 Live Atmospheric Metric Tiles (2 Cols span) */}
            <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="glass-card p-4 rounded-xl border border-slate-800/80 space-y-1.5">
                <span className="text-xs text-slate-400 flex items-center gap-1.5 font-semibold">
                  <Droplets className="h-4 w-4 text-sky-400" /> Rainfall (Current)
                </span>
                <div className="text-2xl font-extrabold text-white">{current.precip_mm ?? 0} mm</div>
                <span className="text-[11px] text-slate-400">
                  Cloud Cover: <strong className="text-slate-200">{current.cloud ?? 0}%</strong>
                </span>
              </div>

              <div className="glass-card p-4 rounded-xl border border-slate-800/80 space-y-1.5">
                <span className="text-xs text-slate-400 flex items-center gap-1.5 font-semibold">
                  <Thermometer className="h-4 w-4 text-cyan-400" /> Relative Humidity
                </span>
                <div className="text-2xl font-extrabold text-white">{current.humidity ?? '--'}%</div>
                <span className="text-[11px] text-slate-400">
                  Dew Point: <strong className="text-slate-200">{formatTemp(current.dewpoint_c, current.dewpoint_f)}</strong>
                </span>
              </div>

              <div className="glass-card p-4 rounded-xl border border-slate-800/80 space-y-1.5">
                <span className="text-xs text-slate-400 flex items-center gap-1.5 font-semibold">
                  <Wind className="h-4 w-4 text-emerald-400" /> Wind Speed
                </span>
                <div className="text-2xl font-extrabold text-white">{current.wind_kph ?? '--'} km/h</div>
                <span className="text-[11px] text-slate-400">
                  Direction: <strong className="text-slate-200">{current.wind_dir || '--'}</strong> (Gust {current.gust_kph ?? '--'} km/h)
                </span>
              </div>

              <div className="glass-card p-4 rounded-xl border border-slate-800/80 space-y-1.5">
                <span className="text-xs text-slate-400 flex items-center gap-1.5 font-semibold">
                  <Gauge className="h-4 w-4 text-purple-400" /> Barometric Pressure
                </span>
                <div className="text-2xl font-extrabold text-white">{current.pressure_mb ?? '--'} hPa</div>
                <span className="text-[11px] text-slate-400">Sea-level atmospheric</span>
              </div>

              <div className="glass-card p-4 rounded-xl border border-slate-800/80 space-y-1.5">
                <span className="text-xs text-slate-400 flex items-center gap-1.5 font-semibold">
                  <Eye className="h-4 w-4 text-blue-400" /> Visibility
                </span>
                <div className="text-2xl font-extrabold text-white">{current.vis_km ?? '--'} km</div>
                <span className="text-[11px] text-slate-400">Horizontal surface range</span>
              </div>

              <div className="glass-card p-4 rounded-xl border border-slate-800/80 space-y-1.5">
                <span className="text-xs text-slate-400 flex items-center gap-1.5 font-semibold">
                  <Sun className="h-4 w-4 text-amber-400" /> UV Index
                </span>
                <div className="text-2xl font-extrabold text-white">{current.uv ?? '--'}</div>
                <span className="text-[11px] text-slate-400">
                  {(current.uv || 0) >= 8 ? 'Very High' : (current.uv || 0) >= 6 ? 'High' : (current.uv || 0) >= 3 ? 'Moderate' : 'Low'} Exposure
                </span>
              </div>
            </div>
          </div>

          {/* 3-Day Forecast Selector Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {forecastDays.map((dayObj, idx) => {
              const isSelected = idx === selectedDayIndex;
              const dateLabel = new Date(`${dayObj.date}T00:00:00`).toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric'
              });
              return (
                <button
                  key={dayObj.date}
                  type="button"
                  onClick={() => setSelectedDayIndex(idx)}
                  className={`p-4 rounded-xl border text-left transition flex items-center justify-between ${
                    isSelected
                      ? 'bg-cyan-500/10 border-cyan-500/60 shadow-lg shadow-cyan-950/40'
                      : 'glass-card border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-cyan-300">
                      {idx === 0 ? `Today (${dateLabel})` : idx === 1 ? `Tomorrow (${dateLabel})` : dateLabel}
                    </div>
                    <div className="text-sm font-semibold text-white">{dayObj.day?.condition?.text}</div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-3">
                      <span>Rain: <strong className="text-sky-300">{dayObj.day?.daily_chance_of_rain ?? 0}%</strong></span>
                      <span>Precip: <strong className="text-slate-200">{dayObj.day?.totalprecip_mm ?? 0} mm</strong></span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    {dayObj.day?.condition?.icon && (
                      <img src={`https:${dayObj.day.condition.icon}`} alt="" className="h-10 w-10" />
                    )}
                    <div className="text-xs font-bold text-white">
                      {formatTemp(dayObj.day?.maxtemp_c, dayObj.day?.maxtemp_f)}{' '}
                      <span className="text-slate-400 font-normal">
                        / {formatTemp(dayObj.day?.mintemp_c, dayObj.day?.mintemp_f)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Hourly Forecast Chart */}
          <div className="glass-card p-6 rounded-xl border border-slate-800/80 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Cloud className="h-4 w-4 text-cyan-400" /> 24-Hour Temperature & Precipitation Forecast ({activeDay?.date})
                </h3>
                <p className="text-xs text-slate-400">
                  Hourly progression of ambient temperature (°{unit}) and projected rainfall (mm)
                </p>
              </div>
              {activeDay?.astro && (
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span className="flex items-center gap-1"><Sunrise className="h-3.5 w-3.5 text-amber-400" /> {activeDay.astro.sunrise}</span>
                  <span className="flex items-center gap-1"><Sunset className="h-3.5 w-3.5 text-orange-400" /> {activeDay.astro.sunset}</span>
                </div>
              )}
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={hourlyChartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis yAxisId="temp" stroke="#38bdf8" fontSize={11} tickLine={false} unit={`°${unit}`} />
                  <YAxis yAxisId="rain" orientation="right" stroke="#60a5fa" fontSize={11} tickLine={false} unit="mm" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                    labelStyle={{ color: '#94a3b8' }}
                  />
                  <Legend verticalAlign="top" height={32} iconType="circle" />
                  <Bar yAxisId="rain" dataKey="rain" fill="#3b82f6" name="Rainfall (mm)" opacity={0.7} radius={[4, 4, 0, 0]} />
                  <Area yAxisId="temp" type="monotone" dataKey="temp" stroke="#06b6d4" strokeWidth={2.5} fillOpacity={1} fill="url(#tempGrad)" name={`Temperature (°${unit})`} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Scrollable Hourly Strip */}
            <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-2 border-t border-slate-800/80">
              {(activeDay?.hour || []).map((h) => (
                <div
                  key={h.time_epoch}
                  className="min-w-[82px] p-2.5 rounded-lg bg-slate-950/70 border border-slate-800/80 flex flex-col items-center space-y-1 shrink-0 text-center"
                >
                  <span className="text-[11px] font-mono text-slate-400">{h.time?.split(' ')[1]}</span>
                  {h.condition?.icon && (
                    <img src={`https:${h.condition.icon}`} alt={h.condition.text} className="h-8 w-8" />
                  )}
                  <span className="text-sm font-bold text-white">{formatTemp(h.temp_c, h.temp_f)}</span>
                  <span className="text-[10px] text-sky-400 font-medium">
                    {h.chance_of_rain ?? 0}% • {h.precip_mm ?? 0}mm
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
