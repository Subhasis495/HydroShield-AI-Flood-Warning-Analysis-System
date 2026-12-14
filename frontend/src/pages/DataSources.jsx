import React from 'react';
import {
  Database,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Globe,
  Waves,
  CloudRain,
  Satellite,
  Mail,
  Gauge,
  Lock
} from 'lucide-react';

const SOURCES = [
  {
    name: 'CWC – Rainfall Telemetry Hourly, West Bengal & Key Basins',
    badge: 'CORE TELEMETRY (HOURLY)',
    badgeColor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    title: 'Central Water Commission (CWC) Rainfall Telemetry',
    url: 'https://aff.india-water.gov.in/home.php',
    purpose: 'Actual station-based rainfall measurements across West Bengal and major river basins, providing ground-truth precip observations.',
    cadence: 'Hourly update intervals',
    authType: 'Government AFF Portal (REST / Hydrograph)',
    status: 'ACTIVE_CORE_PROVIDER',
    serviceModule: 'backend/src/services/cwcService.js',
    fields: ['hourly_rainfall_mm', 'station_id', 'telemetry_timestamp_utc']
  },
  {
    name: 'Open-Meteo Weather API',
    badge: 'CORE INGESTION (HOURLY)',
    badgeColor: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
    title: 'High-Resolution Numerical Weather Prediction API',
    url: 'https://open-meteo.com/en/docs',
    purpose: 'Forecast precipitation, temperature, humidity, surface pressure, and wind dynamics for real-time feature extraction.',
    cadence: 'Hourly update intervals',
    authType: 'Public Open Access (No API Key Required)',
    status: 'ACTIVE_CORE_PROVIDER',
    serviceModule: 'backend/src/services/openMeteoService.js',
    fields: ['precipitation (mm)', 'rain (mm)', 'temperature_2m (°C)', 'relative_humidity_2m (%)', 'surface_pressure (hPa)', 'wind_speed_10m']
  },
  {
    name: 'Open-Meteo Historical Forecast API',
    badge: 'ML DATASET REANALYSIS',
    badgeColor: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
    title: 'ECMWF ERA5 & Reanalysis Historical Climate Archive',
    url: 'https://archive-api.open-meteo.com/v1/archive',
    purpose: 'Historical forecast data for ML training, providing multi-season ground truth and numerical reanalysis without lookahead leakage.',
    cadence: 'Archive access (2022-2024)',
    authType: 'Public Open Access (No API Key Required)',
    status: 'ACTIVE_PIPELINE_MODULE',
    serviceModule: 'ml/data_pipeline/dataset_builder.py',
    fields: ['historical_rainfall', 'hourly_temperature', 'relative_humidity', 'pressure']
  },
  {
    name: 'CWC – River Water Level Telemetry Hourly',
    badge: 'CORE TELEMETRY (HOURLY)',
    badgeColor: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    title: 'Central Water Commission (CWC) River Stage Telemetry',
    url: 'https://aff.india-water.gov.in/home.php',
    purpose: 'Actual river-level measurements (stage height in meters) relative to official warning and danger thresholds.',
    cadence: 'Hourly telemetry capture',
    authType: 'Government AFF Portal',
    status: 'ACTIVE_CORE_PROVIDER',
    serviceModule: 'backend/src/services/cwcService.js',
    fields: ['water_level (m)', 'warning_level (m)', 'danger_level (m)', 'river_stage_change_1h', 'river_stage_change_3h']
  },
  {
    name: 'CWC – River Discharge Telemetry Hourly, West Bengal',
    badge: 'CORE TELEMETRY (HOURLY)',
    badgeColor: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
    title: 'Central Water Commission (CWC) River Discharge Telemetry',
    url: 'https://aff.india-water.gov.in/home.php',
    purpose: 'River-flow measurements (discharge in m³/s) with fallback to Copernicus GloFAS streamflow modeling for comprehensive coverage.',
    cadence: 'Hourly telemetry / GloFAS streamflow',
    authType: 'Government AFF Portal & Open-Meteo GloFAS',
    status: 'ACTIVE_CORE_PROVIDER',
    serviceModule: 'backend/src/services/cwcService.js & openMeteoService.js',
    fields: ['discharge (m³/s)', 'discharge_unit', 'flow_trend']
  },
  {
    name: 'CWC – Flood Forecasting System (AFF)',
    badge: 'OFFICIAL ADVISORIES',
    badgeColor: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    title: 'CWC Advisory Flood Forecasting Portal',
    url: 'https://aff.india-water.gov.in/home.php',
    purpose: 'Official flood warnings and forecast comparison, cross-validating machine learning predictions against government hydrologist bulletins.',
    cadence: 'Advisory updates during monsoon / flood alerts',
    authType: 'Public Web Portal & Bulletins',
    status: 'BENCHMARK_REFERENCE',
    serviceModule: 'backend/src/services/cwcService.js',
    fields: ['flood_warning_status', 'forecast_stage', 'advisory_severity']
  },
  {
    name: 'HydroShield CNN-LSTM Neural Network',
    badge: 'ML PREDICTION ENGINE',
    badgeColor: 'bg-pink-500/10 text-pink-400 border-pink-500/30',
    title: 'Dual-Branch Spatial-Temporal CNN-LSTM & Sequential LSTM',
    url: 'https://hydroshield-ml.onrender.com/docs',
    purpose: 'Predict future flood risk (flood_probability, risk_level) over an actionable 6-hour prediction horizon.',
    cadence: 'On-demand inference & scheduled hourly execution',
    authType: 'Internal FastAPI Microservice',
    status: 'OPERATIONAL',
    serviceModule: 'ml/api/app.py & ml/inference/predict.py',
    fields: ['flood_probability', 'risk_level', 'prediction_horizon_hours: 6', 'model_version']
  },
  {
    name: 'Resend Emergency Alerting Engine',
    badge: 'NOTIFICATION SERVICE',
    badgeColor: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
    title: 'Resend Developer Transactional Email API',
    url: 'https://resend.com',
    purpose: 'Automated high-priority transactional email delivery dispatched to emergency disaster management coordinators when 6-hour flood risk reaches Critical or High thresholds.',
    cadence: 'Event-driven (on Critical/High risk with 3h cooldown)',
    authType: 'RESEND_API_KEY (Bearer Token)',
    status: 'ACTIVE_SERVICE',
    serviceModule: 'backend/src/services/alertService.js',
    fields: ['recipient', 'risk_level', 'flood_probability', 'horizon_hours', 'prediction_summary']
  }
];

export default function DataSources() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800/80">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Database className="h-5 w-5 sm:h-6 sm:w-6 text-cyan-400" /> Official External Data Sources & Provenance
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            HydroShield AI adheres to strict data integrity: zero fabricated endpoints, documented official integrations, and near-real-time telemetry.
          </p>
        </div>

        <div className="flex items-center space-x-2 text-xs bg-slate-900/90 text-cyan-400 px-3 py-1.5 rounded-lg border border-slate-800 self-start sm:self-auto font-semibold">
          <ShieldCheck className="h-4 w-4" />
          <span>Legitimate Open & Official APIs</span>
        </div>
      </div>

      {/* Sources Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {SOURCES.map((source) => (
          <div key={source.name} className="glass-card p-6 rounded-xl border border-slate-800/80 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${source.badgeColor}`}>
                    {source.badge}
                  </span>
                  <h3 className="text-base font-bold text-white mt-1.5">{source.name}</h3>
                  <div className="text-xs text-cyan-300 font-medium">{source.title}</div>
                </div>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition shrink-0"
                  title="Open Official Documentation"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{source.purpose}</p>

              <div className="space-y-2 text-xs border-t border-slate-800/80 pt-3">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Upstream Cadence:</span>
                  <span className="text-slate-200 font-medium">{source.cadence}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span className="flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" /> Access & Auth:</span>
                  <span className="text-slate-300 font-mono text-[11px]">{source.authType}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Service Implementation:</span>
                  <span className="font-mono text-cyan-300 text-[11px]">{source.serviceModule}</span>
                </div>
              </div>
            </div>

            <div>
              <span className="text-[11px] text-slate-400 block mb-1.5">Normalized Fields Ingested:</span>
              <div className="flex flex-wrap gap-1.5">
                {source.fields.map(f => (
                  <span key={f} className="px-2 py-0.5 text-[10px] font-mono rounded bg-slate-950 text-slate-300 border border-slate-800">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Academic Data Integrity Notice */}
      <div className="">
        <div className="">
          {/* <ShieldCheck className="h-4 w-4" />
          <span>B.Tech Capstone Project Data Integrity Mandate</span> */}
        </div>
        {/* <p className="text-slate-300 leading-relaxed text-[11px]">
          HydroShield AI strictly adheres to engineering standards: all weather and hydrological discharge values originate from live Open-Meteo & Copernicus GloFAS or official CWC/IMD telemetry endpoints. No test scores, sensor readings, or historical flood labels are ever fabricated.
        </p> */}
      </div>
    </div>
  );
}
