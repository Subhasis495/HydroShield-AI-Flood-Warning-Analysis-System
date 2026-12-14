# Machine Learning Microservice API Reference

Base URL: `http://localhost:8000`
Entrypoint: `uvicorn serving.app:app --port 8000` (run from `ml/`)
Optional Auth Header: `X-API-Key: <ML_API_KEY>` (enforced on `/model-info` and `/predict` when `ML_API_KEY` is set)

---

## 1. Healthcheck
- **Endpoint:** `GET /health`
- **Response:**
  ```json
  {
    "status": "healthy",
    "model_loaded": true,
    "model_version": "lstm_v2.0_synthetic_demo",
    "data_source": "SYNTHETIC",
    "is_demo_model": true,
    "load_error": null
  }
  ```

---

## 2. Model Metadata & Metrics
- **Endpoint:** `GET /model-info`
- **Description:** Exposes `model_config.json` (feature columns, sequence length, risk thresholds, station metadata, split years) and `metrics.json` (accuracy, precision, recall, F1, ROC-AUC, PR-AUC, Brier score, onset subset, and baseline comparisons).

---

## 3. Predict Flood Risk
- **Endpoint:** `POST /predict`
- **Description:** Accepts raw chronological or unordered hourly observations (`history`, minimum `95` hourly rows for full 72h lookback + 24h sequence), aligns them onto an hourly UTC grid using `serving/features.py`, scales with `scaler.joblib`, runs `lstm_model.keras`, and calibrates probabilities via `calibrator.joblib` (`IsotonicRegression`).
- **Safe Degradation:** If the model is unavailable, `history` has fewer than 95 hourly rows, data is stale (`> ML_MAX_STALENESS_HOURS`, default `6h`), or `level_unit` mismatches the trained model (`'m'`), the service returns `degraded: true` with a transparent rule-based fallback (`model_version: "fallback_rule_based"`).
- **Request Body:**
  ```json
  {
    "location_id": "CWC_PATNA_001",
    "history": [
      {
        "timestamp": "2026-12-13T04:00:00Z",
        "river_level": 47.85,
        "rainfall": 4.2,
        "temperature": 26.5,
        "humidity": 82.0
      }
    ],
    "warning_level": 48.6,
    "danger_level": 49.6,
    "level_unit": "m",
    "as_of": "2026-12-13T05:00:00Z"
  }
  ```
- **Response:**
  ```json
  {
    "location_id": "CWC_PATNA_001",
    "prediction_time": "2026-12-13T05:00:00+00:00",
    "horizon_hours": 6,
    "flood_probability": 0.4215,
    "raw_probability": 0.512,
    "risk_level": "MODERATE",
    "model_version": "lstm_v2.0_synthetic_demo",
    "data_source": "SYNTHETIC",
    "is_demo_model": true,
    "station_match": true,
    "level_unit": "m",
    "history_hours_used": 100,
    "data_quality": {
      "hours": 100,
      "river_missing_frac": 0.0,
      "rain_missing_frac": 0.0
    },
    "degraded": false,
    "degraded_reasons": [],
    "warnings": [],
    "latest_features": {
      "rainfall_1h": 4.2,
      "rainfall_3h": 11.4,
      "rainfall_6h": 21.0,
      "rainfall_12h": 34.5,
      "rainfall_24h": 58.2,
      "rainfall_72h": 112.0,
      "river_level": 48.2,
      "river_level_change_1h": 0.05,
      "river_level_change_3h": 0.14,
      "river_level_change_6h": 0.25,
      "distance_to_danger": 1.4,
      "distance_to_warning": 0.4,
      "temperature": 26.5,
      "humidity": 82.0
    }
  }
  ```
