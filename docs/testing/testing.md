# Testing Architecture & Verification Protocols

HydroShield AI includes automated test suites across all three tiers:

---

## 1. Backend REST API & Auth Tests
- **Framework:** Node.js native test runner (`node:test`, `node:assert`).
- **Test Files:**
  - `backend/tests/api.test.js` — Healthcheck, locations, geospatial risk map, WeatherAPI city search (`/api/weather/search`), WeatherAPI live forecast (`/api/weather/forecast`), and verification that removed `/api/model/status` returns `404`.
  - `backend/tests/auth.test.js` — Full Sign-Up (`/api/auth/register`), Resend OTP verification (`/api/auth/verify-signup-otp`), protected `/api/auth/me` (401 without token, 200 with Bearer token), `GET /api/users/profile`, `PUT /api/users/profile` (including role/verification escalation protection), `PATCH /api/users/change-password`, login, logout, and profile deletion.
  - `backend/tests/weatherAndNwic.test.js` — WeatherAPI.com normalization and NWIC West Bengal datastore queries (rainfall, river water level, river discharge).
  - `backend/tests/openMeteo.test.js` — Open-Meteo Weather and Flood API parameterized URLs.
- **Execution:**
  ```powershell
  cd backend
  $env:NODE_ENV='test'; node --test tests/api.test.js tests/auth.test.js
  ```

---

## 2. Machine Learning Serving & Pipeline Tests
- **Framework:** Python standard `unittest` + FastAPI `TestClient`.
- **Files:**
  - `ml/tests/test_serving.py` — Tests `/health`, `/model-info`, `/predict` (normal and rising flood conditions), and safe `degraded: true` fallback on insufficient history (<95h) or `level_unit` mismatch.
  - `ml/tests/test_pipeline.py` — Legacy feature-engineering and inference checks.
- **Execution:**
  ```powershell
  cd ml
  python -m unittest tests/test_serving.py -v
  python -m unittest tests/test_pipeline.py -v
  ```

---

## 3. Frontend Build Verification
- **Framework:** Vite production bundler.
- **Execution:**
  ```powershell
  cd frontend
  npm run build
  ```
- **Coverage:**
  - Zero syntax/JSX compilation errors across all routes (`/Sign-Up`, `/login`, `/`, `/weather`, `/map`, `/locations`, `/analytics`, `/data-sources`, `/system-status`, `/profile`).
  - Generates optimized client bundle in `dist/`.
