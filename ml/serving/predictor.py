"""
HydroShield AI - inference wrapper.

The backend sends RAW hourly history; this module builds the 24-step feature window with the
SAME code used in training (serving/features.py) and returns a calibrated flood probability.
If anything is unsafe (no model, unit mismatch, too little/stale data) it returns a clearly flagged
rule-based result (`degraded: true`) instead of a misleading model output.
"""

import json
import os
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from . import features as F

DEFAULT_ARTIFACTS_DIR = Path(__file__).resolve().parents[1] / "models" / "artifacts"
MAX_STALENESS_HOURS = float(os.getenv("ML_MAX_STALENESS_HOURS", "6"))


def _strip_newer_keras_keys(obj):
    if isinstance(obj, dict):
        for key in ("input_axes", "output_axes", "quantization_config"):
            obj.pop(key, None)
        for v in obj.values():
            _strip_newer_keras_keys(v)
    elif isinstance(obj, list):
        for v in obj:
            _strip_newer_keras_keys(v)


def _load_keras_compat(keras, model_path: Path):
    """Load a .keras archive, stripping newer Keras 3.12+ config keys if running on Keras 3.11."""
    try:
        return keras.models.load_model(model_path, compile=False)
    except (TypeError, ValueError) as exc:
        msg = str(exc)
        if not any(k in msg for k in ("input_axes", "output_axes", "quantization_config")):
            raise
        with tempfile.NamedTemporaryFile(suffix=".keras", delete=False) as tmp:
            tmp_path = Path(tmp.name)
        try:
            with zipfile.ZipFile(model_path, "r") as zin, zipfile.ZipFile(tmp_path, "w") as zout:
                for item in zin.infolist():
                    data = zin.read(item.filename)
                    if item.filename == "config.json":
                        cfg = json.loads(data.decode("utf-8"))
                        _strip_newer_keras_keys(cfg)
                        data = json.dumps(cfg).encode("utf-8")
                    zout.writestr(item, data)
            return keras.models.load_model(tmp_path, compile=False)
        finally:
            tmp_path.unlink(missing_ok=True)


class FloodPredictor:
    def __init__(self, artifacts_dir=None):
        self.dir = Path(artifacts_dir or os.getenv("MODEL_ARTIFACTS_DIR") or DEFAULT_ARTIFACTS_DIR)
        self.config = None
        self.model = None
        self.scaler = None
        self.calibrator = None
        self.load_error = None
        self.load()

    # ------------------------------------------------------------------ loading
    def load(self):
        try:
            self.config = json.loads((self.dir / "model_config.json").read_text())
            if list(self.config["feature_columns"]) != list(F.FEATURE_COLUMNS):
                raise RuntimeError("model_config feature_columns differ from serving/features.py - retrain (notebooks 02-03).")
            import joblib
            from tensorflow import keras

            self.model = _load_keras_compat(keras, self.dir / "lstm_model.keras")
            self.scaler = joblib.load(self.dir / "scaler.joblib")
            cal = self.dir / "calibrator.joblib"
            self.calibrator = joblib.load(cal) if cal.exists() else None
            self.load_error = None
        except Exception as exc:  # keep the API alive and report why
            self.model = None
            self.load_error = f"{type(exc).__name__}: {exc}"

    @property
    def ready(self) -> bool:
        return self.model is not None and self.scaler is not None and self.config is not None

    def risk_level(self, p: float) -> str:
        t = (self.config or {}).get("risk_thresholds", {"MODERATE": 0.30, "HIGH": 0.60, "CRITICAL": 0.85})
        return "CRITICAL" if p >= t["CRITICAL"] else "HIGH" if p >= t["HIGH"] else "MODERATE" if p >= t["MODERATE"] else "LOW"

    def _station_match(self, location_id):
        """True/False if the model's training station is known, else None. The model is station-specific."""
        trained_for = ((self.config or {}).get("station") or {}).get("location_id")
        if not trained_for or not location_id:
            return None
        return trained_for == location_id

    # ------------------------------------------------------------------ prediction
    def predict(self, payload: dict) -> dict:
        cfg = self.config or {}
        as_of = pd.to_datetime(payload.get("as_of") or datetime.now(timezone.utc), utc=True)
        base = {
            "location_id": payload.get("location_id"),
            "prediction_time": as_of.isoformat(),
            "horizon_hours": cfg.get("horizon_hours", 6),
            "model_version": cfg.get("model_version", "unavailable"),
            "data_source": cfg.get("data_source"),
            "is_demo_model": bool(cfg.get("is_demo_model", False)),
            "level_unit": cfg.get("level_unit"),
            "station_match": self._station_match(payload.get("location_id")),
        }
        history = payload.get("history") or []
        warning = payload.get("warning_level")
        danger = payload.get("danger_level")
        warnings = []

        if not self.ready:
            return self._fallback(base, history, warning, danger, [f"model_unavailable: {self.load_error}"])

        req_unit = payload.get("level_unit")
        if req_unit and req_unit != cfg["level_unit"]:
            return self._fallback(base, history, warning, danger,
                                  [f"level_unit_mismatch: model expects '{cfg['level_unit']}', request has '{req_unit}'"])

        if base["station_match"] is False:
            warnings.append(f"model was trained for station '{cfg['station']['location_id']}', not '{payload.get('location_id')}' - "
                            "treat as an extrapolation, not a calibrated local forecast")

        if warning is None or danger is None:
            warning = cfg["default_warning_level"] if warning is None else warning
            danger = cfg["default_danger_level"] if danger is None else danger
            warnings.append("using_model_default_thresholds (station thresholds not supplied)")

        hourly, quality = F.prepare_hourly(pd.DataFrame(history), cfg.get("max_level_jump_per_hour"))
        need = cfg["min_history_hours"]
        if len(hourly) < need:
            return self._fallback(base, history, warning, danger, [f"insufficient_history: {len(hourly)} hourly rows, need {need}"])

        last_ts = hourly["timestamp"].iloc[-1]
        age_h = (as_of - last_ts).total_seconds() / 3600.0
        if age_h > MAX_STALENESS_HOURS:
            return self._fallback(base, history, warning, danger, [f"stale_data: newest observation is {age_h:.1f} h old"])

        if quality.get("rain_missing_frac", 0) > 0.25:
            warnings.append(f"rainfall missing for {quality['rain_missing_frac']:.0%} of hours (treated as 0 mm)")
        if quality.get("river_missing_frac", 0) > 0.25:
            warnings.append(f"river level missing for {quality['river_missing_frac']:.0%} of hours")

        feats = F.compute_features(hourly, warning, danger)
        window = feats[F.FEATURE_COLUMNS].tail(cfg["sequence_length"])
        if window.isna().any().any() or len(window) < cfg["sequence_length"]:
            return self._fallback(base, history, warning, danger, ["incomplete_features (river level gap longer than the fill limit)"])

        x = self.scaler.transform(window).astype("float32")[None, ...]
        raw = float(np.asarray(self.model(x, training=False)).ravel()[0])
        p = float(self.calibrator.predict([raw])[0]) if self.calibrator is not None else raw
        p = min(max(p, 0.0), 1.0)

        return {
            **base,
            "flood_probability": round(p, 4),
            "raw_probability": round(raw, 4),
            "risk_level": self.risk_level(p),
            "history_hours_used": int(len(hourly)),
            "data_quality": {k: (round(v, 4) if isinstance(v, float) else v) for k, v in quality.items()},
            "degraded": False,
            "degraded_reasons": [],
            "warnings": warnings,
            "latest_features": {c: round(float(v), 3) for c, v in window.iloc[-1].items()},
        }

    # ------------------------------------------------------------------ fallback
    def _fallback(self, base, history, warning, danger, reasons):
        """Transparent threshold rule - never presented as a model prediction."""
        level = None
        try:
            lv = pd.to_numeric(pd.DataFrame(history).get("river_level"), errors="coerce").dropna()
            level = float(lv.iloc[-1]) if len(lv) else None
        except Exception:
            level = None
        if level is not None and danger is not None and level >= danger:
            p, risk = 0.90, "CRITICAL"
        elif level is not None and warning is not None and level >= warning:
            p, risk = 0.70, "HIGH"
        else:
            p, risk = 0.10, "LOW"
        return {
            **base,
            "model_version": "fallback_rule_based",
            "flood_probability": p,
            "raw_probability": None,
            "risk_level": risk,
            "history_hours_used": len(history),
            "data_quality": {},
            "degraded": True,
            "degraded_reasons": reasons,
            "warnings": ["Rule-based fallback: only compares the latest river level with warning/danger levels."],
            "latest_features": {},
        }
