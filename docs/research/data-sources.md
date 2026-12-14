# Official Meteorological & Hydrological Data Sources

HydroShield AI connects strictly to documented external APIs and official government data portals. It never fabricates external API responses or sensor values.

---

## 1. WeatherAPI.com (Live Weather, Hourly Forecasts & Global City Search)
- **Portal / Docs:** `https://www.weatherapi.com/docs/`
- **Base URL:** `https://api.weatherapi.com/v1`
- **Purpose:** Primary meteorological data provider for scheduled weather ingestion and the interactive **Live Weather Forecasting** dashboard (`/weather`).
- **Endpoints Used:**
  - `/forecast.json` — Current conditions, hourly precipitation (`precip_mm`), temperature (`temp_c` / `temp_f`), humidity, wind speed (`wind_kph`), pressure (`pressure_mb`), UV index, visibility, 3-day outlook, AQI, and weather alerts.
  - `/search.json` — Global city autocomplete and coordinate lookup.
- **Default Coordinates:** `22.42,87.32` (when device geolocation is unavailable or omitted).
- **Authentication:** `WEATHER_API_KEY` stored strictly in `backend/.env` (never exposed to the frontend).
- **Service Adapter:** `backend/src/services/weatherService.js`

---

## 2. Open-Meteo Suite (Weather, GloFAS Flood & Historical Reanalysis)
- **Portal / Docs:** `https://open-meteo.com/en/docs` & `https://open-meteo.com/en/docs/flood-api`
- **Authentication:** Public Open Access (no API key required).
- **Parameterized Endpoints:**
  - **Weather Forecast:** `https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&hourly=rain,temperature_2m&current=rain,temperature_2m&timezone=auto`
  - **Flood API (Copernicus GloFAS):** `https://flood-api.open-meteo.com/v1/flood?latitude={lat}&longitude={lon}&daily=river_discharge,river_discharge_max,river_discharge_min&models=forecast_v4&timezone=auto`
  - **Historical Weather Archive:** `https://archive-api.open-meteo.com/v1/archive?latitude={lat}&longitude={lon}&start_date={start}&end_date={end}&hourly=temperature_2m,rain&timezone=auto`
- **Service Adapter:** `backend/src/services/openMeteoService.js`

---

## 3. NWIC — National Water Data Portal (West Bengal Telemetry)
- **Portal URL:** `https://nwdp.nwic.gov.in`
- **API Endpoint:** `https://nwdp.nwic.gov.in/api/3/action/datastore_search`
- **Datasets & Resource IDs:**
  - **River Discharge (West Bengal - Surface Water Bengal-SW, 1970–2025):** `dbd97ee8-e3de-4fe7-a2be-0283387f5e02` (`District: MEDINIPUR`)
  - **River Water Level (Subernarekha, 2026–2030):** `8f85a8d1-4fe7-454b-8350-0578f23ff71c` (`District: MEDINIPUR`)
  - **Rainfall (West Bengal, 2026–2030):** `9438125e-a2ab-4e0e-9065-9ae17b158791` (`District: West Medinipur`)
- **Common Filters:** `State: West Bengal`, `Agency: West Bengal-Surface Water (Bengal-SW)`
- **Service Adapter:** `backend/src/services/nwicService.js` (integrated into `backend/src/services/cwcService.js`)

---

## 4. Central Water Commission (CWC) / Advisory Flood Forecasting (AFF)
- **Portal URL:** `https://aff.india-water.gov.in/home.php`
- **Purpose:** Official river stage telemetry (`water_level`, `warning_level`, `danger_level`) and benchmark fallback alongside NWIC and Open-Meteo Flood GloFAS.
- **Service Adapter:** `backend/src/services/cwcService.js`

---

## 5. Resend Email Infrastructure
- **Portal URL:** `https://resend.com`
- **Purpose:**
  1. **Account Email Verification:** Sends 6-digit OTP verification codes during user registration (`backend/src/controllers/authController.js`).
  2. **Emergency Flood Alerts:** Dispatches high-priority flood warning emails to emergency coordinators when predicted risk breaches configured thresholds (`backend/src/services/alertService.js`).
