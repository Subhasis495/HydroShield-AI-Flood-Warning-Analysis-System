# HydroShield AI
### AI-Powered Flood Prediction, Live Weather & Emergency Response System
**Final-Year B.Tech Computer Science and Engineering Capstone Project**

---

## 1. Project Overview & Objectives

**HydroShield AI** is a near-real-time hydrological forecasting, live weather intelligence, and emergency response platform. It combines official Indian hydrological telemetry with global meteorological and river-discharge APIs:
- **WeatherAPI.com** (`https://api.weatherapi.com/v1`) — Live weather conditions, 24-hour/3-day forecasts, precipitation (`precip_mm`), and global city search.
- **Open-Meteo Suite** (`https://open-meteo.com`) — Weather Forecast API, Flood API (Copernicus GloFAS `forecast_v4`), and Historical Archive API for ML training.
- **NWIC — National Water Data Portal** (`https://nwdp.nwic.gov.in`) — West Bengal hourly River Discharge, Subernarekha River Water Level, and West Medinipur Rainfall telemetry.
- **Central Water Commission (CWC / AFF)** (`https://aff.india-water.gov.in`) — Official river stage & flood warning benchmark fallback.

The ML pipeline predicts the 6-hour forward-looking target:
> **"Will a flood condition occur at this monitoring station within the next 6 hours?"**

### Core Capabilities:
- **Sign-Up-First Authentication & User Profile:** Default `/Sign-Up` landing experience with **Resend** 6-digit email OTP verification, **JWT** access tokens, `HttpOnly` refresh cookies, **Cloudinary** avatar storage (`cloudinaryService.js`), and a dedicated `/profile` management page.
- **Interactive Live Weather Forecasting (`/weather`):** Automatically detects device GPS coordinates on load (with fallback to `22.42,87.32`), includes global city search autocomplete, `°C`/`°F` toggle, 24h charts, and 3-day outlooks via WeatherAPI.com.
- **Flood Probability & Risk Levels:** Calibrated $[0.0, 1.0]$ confidence score (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`) over a 6-hour horizon.
- **Basin Risk Map (`/map`):** Interactive Leaflet map with color-coded station markers and flood risk zone overlays across 15 stations in West Bengal and major Indian river basins (Subernarekha, Kangsabati, Damodar, Teesta, Ganga, Brahmaputra, Godavari, Krishna).
- **Automated Email & In-App Alerts:** High-risk flood advisories dispatched to subscribed verified users via **Resend** (`emailAlerts`) and surfaced as live dashboard banners via `GET /api/alerts/in-app` (`inAppAlerts`).

---

## 2. Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Leaflet / React Leaflet, Recharts, Lucide Icons, Axios, React Router, `react-hot-toast`.
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, `jsonwebtoken`, `bcryptjs`, `cloudinary`, `node-cron`, Axios, Resend, dotenv, CORS.
- **Machine Learning:** Python 3.11+, TensorFlow/Keras, Scikit-learn, Pandas, NumPy, FastAPI, Uvicorn, Matplotlib.
- **External Data & Cloud Services:** WeatherAPI.com, Open-Meteo (Weather, Flood GloFAS, Archive), NWIC West Bengal Datastore, CWC/AFF, Resend, Cloudinary.

---

## 3. High-Level Architecture

```
   [ Upstream Sources: WeatherAPI.com | Open-Meteo Suite | NWIC / CWC ]
                                    │
                        (Scheduled & On-Demand Proxy)
                                    ▼
           ┌──────────────────────────────────────────────────┐
           │            Node.js Backend & Auth Tier           │
           │  - node-cron Ingestion + WeatherAPI Proxy        │
           │  - JWT + HttpOnly Refresh Cookie Auth            │
           │  - Resend OTP Verification & Flood Alerts        │
           └────────────────────────┬─────────────────────────┘
                                    │
                                    ▼
           ┌──────────────────────────────────────────────────┐
           │               MongoDB Data Tier                  │
           │  - User | Location | RiverObservation            │
           │  - WeatherObservation | Prediction | IngestionLog│
           └────────────────────────┬─────────────────────────┘
                                    │
                 ┌──────────────────┴──────────────────┐
                 ▼                                     ▼
┌──────────────────────────────────────┐  ┌─────────────────────────────────────┐
│       FastAPI ML Microservice        │  │      React.js + Vite Dashboard      │
│ - 6-Hour Forward Forecast Pipeline   │  │ - Sign-Up-First (/Sign-Up, /login)  │
│ - Sequential LSTM & Dual CNN-LSTM    │  │ - Live Weather (/weather)           │
│ - StandardScaler Persistence         │  │ - Basin Risk Map (/map) & /profile  │
└──────────────────────────────────────┘  └─────────────────────────────────────┘
```

---

## 4. Directory Structure

```text
HydroShield-AI/
├── backend/                  # Node.js + Express backend service
│   ├── src/
│   │   ├── config/           # Database & environment configuration (env.js, db.js)
│   │   ├── controllers/      # authController, userController, telemetryController, etc.
│   │   ├── ingestion/        # Rainfall & river level ingestion orchestrators
│   │   ├── jobs/             # node-cron scheduled jobs
│   │   ├── middleware/       # JWT auth middleware (auth.js)
│   │   ├── models/           # Mongoose schemas (User, Location, River, Weather, Prediction, etc.)
│   │   ├── routes/           # REST endpoints (auth, users, locations, telemetry, predictions, system)
│   │   ├── services/         # weatherService, openMeteoService, nwicService, cwcService, alertService, cloudinaryService
│   │   └── server.js         # Express server entrypoint
│   ├── tests/                # Automated API, auth, NWIC & Open-Meteo test suites
│   ├── .env.example
│   └── package.json
│
├── frontend/                 # React 18 + Vite environmental dashboard
│   ├── context/              # AuthContext.jsx (JWT session, login, signup, profile)
│   ├── public/               # logo.png, auth-bg.jpg
│   ├── src/
│   │   ├── components/       # Navbar (avatar menu), Sidebar, RiskBadge, LoadingSkeleton
│   │   ├── layouts/          # AppLayout with emergency alert banners
│   │   ├── pages/            # LoginPage, Dashboard, LiveWeather, RiskMap, LocationDetails, HistoricalAnalytics, DataSources, SystemStatus, ProfilePage
│   │   ├── services/         # Axios API client (api.js)
│   │   ├── utils/            # mapConfig.js (Leaflet tile provider helper)
│   │   └── App.jsx           # Sign-Up-first protected React Router
│   ├── .env.example
│   └── package.json
│
├── ml/                       # Python Machine Learning microservice & pipeline
│   ├── api/                  # FastAPI inference microservice (app.py)
│   ├── data_pipeline/        # Synchronization and anti-leakage feature engineering
│   ├── inference/            # Predictor runtime and model loader
│   ├── labels/               # 6h forward ground-truth flood labeling logic
│   ├── models/artifacts/     # Trained Keras model, fitted scaler, and metrics
│   ├── training/             # LSTM baseline and dual-branch CNN-LSTM training
│   ├── tests/                # ML pipeline unit tests
│   ├── requirements.txt
│   └── .env.example
│
├── docs/                     # Architecture, API, Data Sources, Security & Testing docs
├── docker-compose.yml
└── README.md
```

---

## 5. Getting Started & Local Development

### 1. Prerequisites & Environment Variables
- **Node.js:** v18+ (v22 LTS recommended)
- **Python:** 3.10+ (Python 3.11/3.13 tested)
- **MongoDB:** Local `mongod` or MongoDB Atlas

> **Security Note:** Real `.env` files across all directories (`backend/.env`, `frontend/.env`, `ml/.env`, and root `.env`) are excluded by `.gitignore`. Copy each `.env.example` to `.env` locally and never commit real credentials.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp ml/.env.example ml/.env
```

### 2. Backend Setup
```bash
cd backend
npm install
# Configure backend/.env using backend/.env.example
npm run dev
# Server starts at http://localhost:5000
```

### 3. ML Service Setup
```bash
cd ml
pip install -r requirements.txt
python -m data_pipeline.dataset_builder
python -m training.train
python api/app.py
# Microservice starts at http://localhost:8000
```

### 4. Frontend Dashboard Setup
```bash
cd frontend
npm install
npm run dev
# App launches at http://localhost:5173 (redirects unauthenticated users to /Sign-Up)
```

---

## 6. Running Automated Tests

### Backend API, Auth & Data Source Tests:
```powershell
cd backend
$env:NODE_ENV='test'; node --test tests/api.test.js tests/auth.test.js
node --test tests/weatherAndNwic.test.js tests/openMeteo.test.js
```

### ML Pipeline Unit Tests:
```bash
cd ml
python -m unittest tests/test_pipeline.py
```

### Frontend Production Build:
```bash
cd frontend
npm run build
```

---

## 7. Resend Email Configuration (OTP Verification & Flood Alerts)

Email OTP verification and emergency flood alerts are delivered via **Resend**:
1. Create an account at [resend.com](https://resend.com) and generate an API key.
2. In `backend/.env`, set:
   ```env
   RESEND_API_KEY=re_your_api_key_here
   ALERT_FROM_EMAIL=alerts@yourdomain.com
   ALERT_RECIPIENT_EMAIL=emergency@yourdomain.com
   JWT_SECRET=your_strong_jwt_secret
   WEATHER_API_KEY=your_weatherapi_key
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_cloudinary_api_key
   CLOUDINARY_API_SECRET=your_cloudinary_api_secret
   ```
3. Flood alerts automatically fire when $P \ge 0.60$ with a 3-hour cooldown per station.

---

## 8. Project Verification Checklist

- [x] **Sign-Up-First Auth:** Default `/Sign-Up` landing, Resend OTP verification, JWT + `HttpOnly` refresh cookies, and protected routes.
- [x] **User Profile & Cloudinary Avatars:** `/profile` page with Cloudinary-backed avatar upload, West Bengal district/station preferences, email/in-app alert toggles, and password change.
- [x] **In-App & Email Flood Alerts:** `GET /api/alerts/in-app` dashboard banner advisories + Resend emergency email dispatches.
- [x] **Live Weather Forecasting:** WeatherAPI.com integration with device GPS detection and global city search (`/weather`).
- [x] **Hydrological Telemetry:** NWIC West Bengal datastore + Open-Meteo Weather/Flood/Archive + CWC fallback.
- [x] **Zero-Leakage ML:** Chronological train/val/test split with fitted scaler persistence and 6-hour prediction horizon.
- [x] **Interactive Geospatial Map:** Leaflet Basin Risk Map (`/map`) with color-coded station markers.
- [x] **Documentation:** Updated architecture, data flow, data sources, API, security, and testing docs in `/docs`.
