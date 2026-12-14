# HydroShield AI — Near-Real-Time Data Flow

## Step-by-Step Data Lifecycle

```
[ Scheduled & On-Demand Triggers ]
   │
   ├─ Every 30 mins: weatherJob.js -> weatherService.js (WeatherAPI.com -> Open-Meteo fallback)
   ├─ Every 60 mins: riverJob.js -> cwcService.js (NWIC West Bengal -> CWC AFF -> Open-Meteo Flood GloFAS)
   ├─ Every hour (:15): predictionJob.js -> predictionService.js (FastAPI /predict)
   └─ On-Demand (Frontend): /weather -> GET /api/weather/forecast & /api/weather/search (WeatherAPI.com)
   │
   ▼
[ Normalization & Deduplication ]
   │
   ├─ Timestamps converted to UTC ISO 8601
   ├─ Schema fields mapped: rainfall (mm), temperature (°C), humidity (%), wind_speed (km/h), water_level (m), discharge (m³/s)
   └─ Upsert into MongoDB with compound index { location_id: 1, timestamp: -1 }
   │
   ▼
[ Telemetry Aggregation & ML Inference ]
   │
   ├─ Query latest 24 continuous hourly observations for active location
   ├─ Compute rolling lag features: R_1h, R_3h, R_6h, R_12h, R_24h, R_72h, dW_1h, dW_3h
   ├─ Express calls FastAPI ML microservice POST /predict
   └─ Returns: flood_probability, risk_level, prediction_horizon: 6h
   │
   ▼
[ Storage & Emergency Alert Trigger ]
   │
   ├─ Save Prediction document in MongoDB
   └─ If flood_probability >= 0.60 (HIGH or CRITICAL):
         Evaluate per-station cooldown (3 hours)
         Dispatch HTML emergency advisory email via Resend
   │
   ▼
[ Authenticated Presentation & Visualization ]
   │
   ├─ Unauthenticated visitors at / redirect to /Sign-Up (Resend OTP + JWT session)
   ├─ Authenticated React dashboard queries /api/risk-map, /api/weather/:id, /api/river/:id, /api/predictions/:id/latest
   ├─ /weather detects device GPS (or fallback 22.42,87.32) and supports global city search via WeatherAPI.com
   ├─ Leaflet displays color-coded station markers (Green/Amber/Orange/Red)
   └─ Recharts plots river discharge, rainfall hyetographs, and 24-hour weather forecasts
```
