import os
import sys
import json
from pathlib import Path

# Ensure ML root directory is at the head of sys.path before any local imports
ML_ROOT = str(Path(__file__).resolve().parent.parent)
if ML_ROOT not in sys.path:
    sys.path.insert(0, ML_ROOT)

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from inference.predict import FloodPredictor

app = FastAPI(
    title="HydroShield AI ML Inference Service",
    description="Microservice serving calibrated 6-hour flood risk predictions via LSTM baseline and CNN-LSTM architectures.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize predictor immediately so TestClient / warm startup has it available
ARTIFACTS_DIR = os.path.join(ML_ROOT, 'models', 'artifacts')
predictor = FloodPredictor(artifacts_dir=ARTIFACTS_DIR)

class PredictionRequest(BaseModel):
    location_id: str = Field(..., description="Unique monitoring station/location identifier")
    timestamp: Optional[str] = Field(None, description="UTC observation timestamp")
    river_level: float = Field(..., description="Current water stage in meters")
    danger_level: Optional[float] = Field(None, description="Official danger level in meters")
    warning_level: Optional[float] = Field(None, description="Official warning level in meters")
    rainfall_1h: Optional[float] = Field(0.0, description="1-hour rainfall in mm")
    rainfall_6h: Optional[float] = Field(0.0, description="6-hour accumulated rainfall in mm")
    rainfall_24h: Optional[float] = Field(0.0, description="24-hour accumulated rainfall in mm")
    river_level_change_1h: Optional[float] = Field(0.0, description="1-hour stage change")
    river_level_change_3h: Optional[float] = Field(0.0, description="3-hour stage change")
    temperature: Optional[float] = Field(25.0, description="Ambient temperature in Celsius")
    humidity: Optional[float] = Field(70.0, description="Relative humidity percentage")
    sequence: Optional[List[List[float]]] = Field(None, description="Optional 24h sequence matrix [24, 14]")

@app.on_event("startup")
def startup_event():
    global predictor
    if predictor is None or predictor.model is None:
        predictor = FloodPredictor(artifacts_dir=ARTIFACTS_DIR)
    print(f"[FastAPI Startup] FloodPredictor initialized. Model loaded: {predictor.model is not None}")

@app.get("/health")
def healthcheck():
    model_loaded = predictor is not None and predictor.model is not None
    return {
        "status": "healthy" if model_loaded else "degraded",
        "service": "HydroShield-AI ML Inference API",
        "model_loaded": model_loaded,
        "model_version": predictor.model_version if predictor else "unknown"
    }

@app.get("/model-info")
def get_model_info():
    config_path = os.path.join(ARTIFACTS_DIR, 'model_config.json')
    metrics_path = os.path.join(ARTIFACTS_DIR, 'metrics.json')

    config = {}
    metrics = {}

    if os.path.exists(config_path):
        with open(config_path, 'r') as f:
            config = json.load(f)

    if os.path.exists(metrics_path):
        with open(metrics_path, 'r') as f:
            metrics = json.load(f)

    if not config and not metrics:
        return {
            "status": "UNAVAILABLE",
            "message": "Model evaluation unavailable — training dataset/model not yet evaluated."
        }

    return {
        "status": "ACTIVE",
        "model_config": config,
        "evaluation_metrics": metrics
    }

@app.post("/predict")
def predict_flood(req: PredictionRequest):
    if predictor is None:
        raise HTTPException(status_code=503, detail="Predictor service is initializing.")
    
    try:
        result = predictor.predict(req.model_dump())
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    host = os.getenv("HOST", "0.0.0.0")
    uvicorn.run(app, host=host, port=port)
