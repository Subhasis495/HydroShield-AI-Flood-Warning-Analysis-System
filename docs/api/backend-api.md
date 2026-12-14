# Backend REST API Reference

Base URL: `http://localhost:5000/api`

---

## 1. Authentication & Session Endpoints (`/api/auth`)

- **`POST /api/auth/register`** (and alias `/api/auth/signup`)
  - **Body:** `{ fullName, email, password }`
  - **Description:** Validates input, hashes password with bcrypt, generates a 6-digit OTP (10-minute expiry), and emails it via **Resend**. Returns `{ success: true, requiresOtp: true }`.
- **`POST /api/auth/verify-signup-otp`**
  - **Body:** `{ email, otp }`
  - **Description:** Verifies OTP, marks `isEmailVerified: true`, sets an `HttpOnly` `SameSite=Lax` refresh cookie (`hs_refresh_token`), and returns `{ success: true, token, userData }`.
- **`POST /api/auth/resend-signup-otp`**
  - **Body:** `{ email }`
  - **Description:** Resends a fresh 6-digit OTP via Resend (60-second cooldown enforced).
- **`POST /api/auth/login`**
  - **Body:** `{ email, password }`
  - **Description:** Authenticates verified user, updates `lastLogin`, issues signed JWT access token, and sets `HttpOnly` refresh cookie.
- **`POST /api/auth/refresh`**
  - **Description:** Validates `hs_refresh_token` cookie against `refreshTokenHash` in MongoDB, rotates the refresh token, and returns a new JWT access token.
- **`POST /api/auth/logout`**
  - **Description:** Clears `hs_refresh_token` cookie and revokes `refreshTokenHash` in MongoDB.
- **`GET /api/auth/me`** (and alias `/api/auth/check`) — **Protected (`protectRoutes`)**
  - **Description:** Returns the currently authenticated user profile (without sensitive hashes).

---

## 2. User Profile Endpoints (`/api/users`) — All Protected (`protectRoutes`)

- **`GET /api/users/profile`**
  - **Description:** Fetches the authenticated user's profile fields (`fullName`, `email`, `isEmailVerified`, `role`, `profileImage`, `phoneNumber`, `state`, `district`, `preferredLocation`, `preferredLanguage`, `notificationPreferences`).
- **`PUT /api/users/profile`**
  - **Description:** Updates allowed personal and notification fields. Prevents users from modifying `role`, `isEmailVerified`, `password`, or `refreshTokenHash`.
- **`PATCH /api/users/change-password`**
  - **Body:** `{ currentPassword, newPassword }`
  - **Description:** Verifies current password via bcrypt and updates password hash securely.
- **`DELETE /api/users/profile`**
  - **Description:** Deletes the authenticated user's account.

---

## 3. Live Weather Forecasting Endpoints (WeatherAPI.com)

- **`GET /api/weather/forecast?q=<city_or_lat,lon>&days=3`**
  - **Description:** Proxies WeatherAPI.com `/forecast.json` (defaults to `DEFAULT_LATITUDE,DEFAULT_LONGITUDE` = `22.42,87.32`), returning `location`, `current`, 3-day `forecast` (with 24h `hour` arrays), and `alerts`.
- **`GET /api/weather/search?q=<query>`**
  - **Description:** Proxies WeatherAPI.com `/search.json` for global city autocomplete.

---

## 4. Locations / Stations

- **`GET /api/locations`**
  - **Description:** Returns active hydrological monitoring stations (including West Bengal stations: Farakka Barrage, Durgapur Barrage, Domohani) with coordinates, danger levels, and latest risk status.
- **`GET /api/locations/:locationId`**
  - **Description:** Returns detailed profile for a specific station (e.g. `CWC_PATNA_001`).

---

## 5. Telemetry Endpoints

- **`GET /api/weather/:locationId?limit=48`**
  - **Description:** Chronological stored weather and rainfall observations.
- **`GET /api/river/:locationId?limit=48`**
  - **Description:** Chronological river water levels, discharge, warning levels, and danger levels.

---

## 6. Predictions & Geospatial Risk

- **`GET /api/predictions/:locationId/latest`**
  - **Description:** Latest calibrated 6-hour flood risk prediction for the specified station.
- **`GET /api/predictions/:locationId/history?limit=48`**
  - **Description:** Time-series prediction history.
- **`GET /api/risk-map`**
  - **Description:** Marker array of all monitored stations formatted for the Leaflet Basin Risk Map.

---

## 7. System Health & Ingestion Auditing

- **`GET /api/health`**
  - **Description:** Returns backend operational status, uptime, and MongoDB connection state.
- **`GET /api/ingestion/status`**
  - **Description:** Audit logs of scheduled cron runs for `WEATHERAPI`, `OPEN_METEO_WEATHER`, `NWIC`, `CWC`, and `OPEN_METEO_FLOOD`.
- **`POST /api/ingest/trigger`**
  - **Description:** Triggers an immediate ingestion and prediction cycle across all active stations.
