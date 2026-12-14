# Security Review & Credential Hygiene

## 1. Zero-Hardcoding Enforcement

- **Rule 22–26 Audit:** No API keys, JWT secrets, passwords, database URIs, or tokens are hardcoded in source code.
- **Environment Isolation:** All sensitive credentials (`WEATHER_API_KEY`, `JWT_SECRET`, `RESEND_API_KEY`, `MONGODB_URI`) are strictly loaded from `backend/.env` via `backend/src/config/env.js`.
- **Frontend Isolation:** WeatherAPI.com requests are proxied through the Node.js backend (`/api/weather/forecast`, `/api/weather/search`) so `WEATHER_API_KEY` is never exposed in Vite/React client bundles.
- **Git Hygiene:** `.gitignore` excludes `.env`, `node_modules/`, `dist/`, and Python virtual environments. `.env.example` templates are provided at root, `backend/`, `frontend/`, and `ml/`.

---

## 2. Authentication & Session Security

1. **Password & OTP Hashing:** User passwords and 6-digit email verification OTPs are salted and hashed using `bcryptjs` (cost factor 10) before MongoDB storage.
2. **JWT & Refresh Token Rotation:**
   - Access tokens are signed with `JWT_SECRET` and verified by `protectRoutes` (`Authorization: Bearer <token>` or `token` header).
   - Refresh tokens are stored in `HttpOnly`, `SameSite=Lax` cookies (`hs_refresh_token`), and only their SHA-256 hash (`refreshTokenHash`) is persisted in the `User` document — raw JWTs are never stored in MongoDB.
3. **Privilege Escalation Prevention:** `PUT /api/users/profile` strictly whitelists editable profile fields (`fullName`, `profileImage`, `phoneNumber`, `state`, `district`, `preferredLocation`, `preferredLanguage`, `notificationPreferences`) and blocks users from altering `role`, `isEmailVerified`, `password`, or `refreshTokenHash`.
4. **Sanitized Responses:** Password hashes, OTP hashes, and refresh token hashes are stripped from all API responses.

---

## 3. Network & Application Security

1. **CORS Configuration:** Configured with `credentials: true` to support `HttpOnly` refresh cookies and explicit `allowedHeaders: ['Content-Type', 'Authorization', 'token']`.
2. **Payload Limits & Validation:** JSON body limit set to `1mb` with profile image size validation (< 300 KB).
3. **Information Disclosure Prevention:** In production mode (`NODE_ENV=production`), server errors omit internal stack traces.
4. **Alert Spam Mitigation:**
   - Resend signup OTP enforces a 60-second per-user cooldown.
   - Resend emergency flood alerts enforce a 3-hour per-station cooldown (`ALERT_COOLDOWN_HOURS=3`).
