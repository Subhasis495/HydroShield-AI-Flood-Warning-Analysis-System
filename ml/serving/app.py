"""HydroShield AI - FastAPI inference service.  Run from the ml/ folder:  uvicorn serving.app:app --port 8000"""

import json
import os
import secrets
from contextlib import asynccontextmanager
from typing import List, Optional

from datetime import datetime, timezone
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, model_validator

from .predictor import FloodPredictor

ML_API_KEY = os.getenv("ML_API_KEY", "")          # optional shared secret with the Node backend


class HistoryRow(BaseModel):
    timestamp: str
    river_level: Optional[float] = None
    rainfall: Optional[float] = Field(default=None, description="mm accumulated in that hour")
    temperature: Optional[float] = None
    humidity: Optional[float] = None


class PredictionRequest(BaseModel):
    location_id: str
    history: Optional[List[HistoryRow]] = Field(
        default=None,
        max_length=1000,
        description="Raw observations, any order; the service aligns them to an hourly grid.",
    )
    warning_level: Optional[float] = None
    danger_level: Optional[float] = None
    level_unit: Optional[str] = Field(default=None, description="'m' (stage) or 'm3/s' (discharge); must match the trained model")
    as_of: Optional[str] = Field(default=None, description="ISO time of the prediction; defaults to now (UTC)")

    # Legacy flat payload fields (adapted automatically into a 1-row history if `history` is omitted)
    timestamp: Optional[str] = None
    river_level: Optional[float] = None
    rainfall_1h: Optional[float] = None
    temperature: Optional[float] = None
    humidity: Optional[float] = None

    @model_validator(mode="after")
    def ensure_history(self):
        if not self.history:
            ts = self.timestamp or self.as_of or datetime.now(timezone.utc).isoformat()
            self.history = [
                HistoryRow(
                    timestamp=ts,
                    river_level=self.river_level,
                    rainfall=self.rainfall_1h,
                    temperature=self.temperature,
                    humidity=self.humidity,
                )
            ]
        return self


class PredictionResponse(BaseModel):
    location_id: Optional[str]
    prediction_time: str
    horizon_hours: int
    flood_probability: float
    raw_probability: Optional[float]
    risk_level: str
    model_version: str
    data_source: Optional[str]
    is_demo_model: bool
    station_match: Optional[bool] = None
    level_unit: Optional[str]
    history_hours_used: int
    data_quality: dict
    degraded: bool
    degraded_reasons: List[str]
    warnings: List[str]
    latest_features: dict


def require_key(x_api_key: str = Header(default="")):
    if ML_API_KEY and not secrets.compare_digest(x_api_key, ML_API_KEY):
        raise HTTPException(status_code=401, detail="invalid or missing X-API-Key")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.predictor = FloodPredictor()
    yield


app = FastAPI(title="HydroShield AI - ML Service", version="2.0.0", lifespan=lifespan)


@app.get("/health")
def health():
    p: FloodPredictor = app.state.predictor
    cfg = p.config or {}
    return {"status": "healthy" if p.ready else "degraded", "model_loaded": p.ready, "model_version": cfg.get("model_version"),
            "data_source": cfg.get("data_source"), "is_demo_model": cfg.get("is_demo_model"), "load_error": p.load_error}


@app.get("/model-info", dependencies=[Depends(require_key)])
def model_info():
    p: FloodPredictor = app.state.predictor
    metrics_path = p.dir / "metrics.json"
    metrics = json.loads(metrics_path.read_text()) if metrics_path.exists() else None
    return {"model_loaded": p.ready, "model_config": p.config, "evaluation_metrics": metrics, "load_error": p.load_error}


@app.post("/predict", response_model=PredictionResponse, dependencies=[Depends(require_key)])
def predict(req: PredictionRequest):
    return app.state.predictor.predict(req.model_dump())
