# HydroShield AI — System Architecture Specification

## 1. Architectural Overview

HydroShield AI implements a decoupled 4-tier microservice architecture designed for near-real-time hydrological telemetry ingestion, live global weather forecasting, anti-leakage temporal feature extraction, deep sequential flood risk forecasting, JWT-protected user access, and automated emergency notification dispatch.

```
     [ Upstream Sources: WeatherAPI.com | Open-Meteo Suite | NWIC / CWC ]
                                      │
                           (Periodic Polling & Live Proxy)
                                      ▼
             ┌──────────────────────────────────────────────────┐
             │            Node.js Ingestion & API Tier          │
             │  - node-cron (30m weather, 60m river, hourly ML) │
             │  - WeatherAPI.com, Open-Meteo & NWIC Adapters    │
             │  - JWT + HttpOnly Refresh Cookie Auth Middleware │
             │  - UTC Normalization & Audit Logging             │
             └────────────────────────┬─────────────────────────┘
                                      │
                                      ▼
             ┌──────────────────────────────────────────────────┐
             │               MongoDB Data Tier                  │
             │  - User (Auth, Verification, Profile & Alerts)   │
             │  - Location (Geospatial station metadata)        │
             │  - RiverObservation & WeatherObservation (TS)    │
             │  - FloodEvent, Prediction & IngestionLog         │
             └────────────────────────┬─────────────────────────┘
                                      │
                   ┌──────────────────┴──────────────────┐
                   ▼                                     ▼
┌──────────────────────────────────────┐  ┌─────────────────────────────────────┐
│       FastAPI ML Microservice        │  │       Express Application Tier      │
│ - 6-Hour Forward Forecast Pipeline   │  │ - Protected REST APIs (/api/*)      │
│ - Sequential LSTM & Dual CNN-LSTM    │  │ - Resend Email OTP & Flood Alerts   │
│ - StandardScaler Scaler Persistence  │  │ - Live Weather & City Search Proxy  │
└──────────────────────────────────────┘  └──────────────────┬──────────────────┘
                                                             │
                                                             ▼
                                          ┌─────────────────────────────────────┐
                                          │      React.js + Vite Dashboard      │
                                          │ - Sign-Up-First Auth & /profile     │
                                          │ - Interactive Live Weather Forecast │
                                          │ - Leaflet Basin Flood Risk Map      │
                                          │ - Recharts Hydrographs & Analytics  │
                                          └─────────────────────────────────────┘
```

## 2. Component Responsibilities

1. **Ingestion & Weather Proxy Layer:**
   - Connects to **WeatherAPI.com** (`https://api.weatherapi.com/v1`) for real-time weather, hourly forecasts, and global city autocomplete (`/api/weather/forecast`, `/api/weather/search`).
   - Connects to **Open-Meteo** (Weather Forecast, Flood API GloFAS `forecast_v4`, and Historical Archive) and **NWIC** (National Water Data Portal — West Bengal hourly River Discharge, Subernarekha River Water Level, and West Medinipur Rainfall), with CWC/AFF fallback.
   - Every observation is normalized to UTC without fabricating unavailable sensor values.
2. **Authentication & User Profile Tier:**
   - Sign-Up-first flow (`/Sign-Up` default landing page) backed by MongoDB `User` collection, `bcryptjs` password/OTP hashing, **Resend** 6-digit email verification, JWT access tokens, and `HttpOnly` `SameSite=Lax` refresh cookies.
   - All application routes and user profile endpoints (`/api/users/profile`, `/api/users/change-password`) are protected via `protectRoutes` JWT middleware.
3. **Storage Tier:** MongoDB Atlas / local MongoDB cluster utilizing compound indexes (`{ location_id: 1, timestamp: -1 }`) for time-series deduplication and indexed `User` documents.
4. **Machine Learning Microservice:** Isolated Python FastAPI engine serving calibrated probabilities for the 6-hour prediction target ($y_{t+6} \in \{0, 1\}$).
5. **Emergency Alerting:** Integrated with **Resend** (`alertService.js`) for both high-risk flood email advisories ($P \ge 0.60$, 3-hour per-station cooldown) and account verification OTP emails (`authController.js`).
6. **Presentation Layer:** Built with React 18, Vite, Tailwind CSS, Leaflet, Recharts, and `react-hot-toast`. Includes Sign-Up/Login with blurred telemetry backdrop, Dashboard KPIs, Interactive Live Weather Forecasting (with device GPS detection & global city search), Basin Risk Map, Station Telemetry, Historical Analytics, Data Sources, System Status, and User Profile management.
