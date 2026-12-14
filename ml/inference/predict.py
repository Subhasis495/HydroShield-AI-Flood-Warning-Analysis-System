"""
HydroShield AI - Production Inference Engine
Loads trained model artifacts, performs input validation, applies fitted scalers,
and computes calibrated 6-hour flood risk probabilities.
"""

import os
import sys
import json
import joblib
import pandas as pd
import numpy as np
import tensorflow as tf

# Ensure ml root is always at the head of sys.path
ML_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ML_ROOT not in sys.path:
    sys.path.insert(0, ML_ROOT)

from data_pipeline.feature_engineering import FEATURE_COLUMNS

class FloodPredictor:
    def __init__(self, artifacts_dir: str = None):
        self.artifacts_dir = artifacts_dir or os.path.join(ML_ROOT, 'models', 'artifacts')
        self.model = None
        self.scaler = None
        self.config = None
        self.model_version = 'lstm_baseline_v1.0'
        self.seq_len = 24
        self.load_artifacts()

    def load_artifacts(self):
        model_path = os.path.join(self.artifacts_dir, 'model.keras')
        scaler_path = os.path.join(self.artifacts_dir, 'scaler.joblib')
        config_path = os.path.join(self.artifacts_dir, 'model_config.json')

        if os.path.exists(config_path):
            with open(config_path, 'r') as f:
                self.config = json.load(f)
                self.model_version = self.config.get('model_version', 'lstm_baseline_v1.0')
                self.seq_len = self.config.get('sequence_length', 24)

        if os.path.exists(scaler_path):
            self.scaler = joblib.load(scaler_path)
            print(f"[Predictor] Loaded StandardScaler from {scaler_path}")
        else:
            print(f"[Predictor Warning] Scaler not found at {scaler_path}")

        if os.path.exists(model_path):
            self.model = tf.keras.models.load_model(model_path)
            print(f"[Predictor] Loaded Keras model from {model_path}")
        else:
            print(f"[Predictor Warning] Model not found at {model_path}")

    def predict(self, input_features: dict) -> dict:
        """
        Accepts dictionary containing recent observation features and predicts 6-hour flood risk.
        """
        location_id = input_features.get('location_id', 'UNKNOWN')
        timestamp = input_features.get('timestamp') or pd.Timestamp.now(tz='UTC').isoformat()

        # If model or scaler is not loaded, use a conservative deterministic fallback
        if self.model is None or self.scaler is None:
            water = input_features.get('river_level', 0)
            danger = input_features.get('danger_level') or 49.60
            warning = input_features.get('warning_level') or 48.60

            if water >= danger:
                prob = 0.95
                risk = 'CRITICAL'
            elif water >= warning:
                prob = 0.70
                risk = 'HIGH'
            else:
                prob = 0.10
                risk = 'LOW'

            return {
                'location_id': location_id,
                'prediction_time': timestamp,
                'horizon_hours': 6,
                'flood_probability': round(prob, 4),
                'risk_level': risk,
                'model_version': 'fallback_rule_based'
            }

        # Check if caller supplied an explicit [seq_len, num_features] sequence
        sequence = input_features.get('sequence')
        if sequence is not None and len(sequence) == self.seq_len:
            seq_array = np.array(sequence, dtype=np.float32)
            scaled_seq = self.scaler.transform(seq_array)
            input_tensor = np.expand_dims(scaled_seq, axis=0)
        else:
            # Construct feature vector from snapshot fields
            row = []
            for col in FEATURE_COLUMNS:
                val = input_features.get(col, 0.0)
                if val is None:
                    val = 0.0
                row.append(float(val))

            row_array = np.array([row], dtype=np.float32)
            scaled_row = self.scaler.transform(row_array)
            # Tile row across 24h lookback sequence window
            input_tensor = np.tile(scaled_row, (1, self.seq_len, 1))

        # Model inference
        prob_array = self.model.predict(input_tensor, verbose=0)
        raw_prob = float(prob_array[0][0])
        prob = min(1.0, max(0.0, raw_prob))

        # Risk level classification
        if prob >= 0.85:
            risk = 'CRITICAL'
        elif prob >= 0.60:
            risk = 'HIGH'
        elif prob >= 0.30:
            risk = 'MODERATE'
        else:
            risk = 'LOW'

        return {
            'location_id': location_id,
            'prediction_time': timestamp,
            'horizon_hours': 6,
            'flood_probability': round(prob, 4),
            'risk_level': risk,
            'model_version': self.model_version
        }

if __name__ == '__main__':
    predictor = FloodPredictor()
    test_res = predictor.predict({
        'location_id': 'TEST_001',
        'river_level': 49.8,
        'danger_level': 49.6,
        'warning_level': 48.6,
        'rainfall_1h': 35.0,
        'rainfall_6h': 85.0,
        'rainfall_24h': 140.0
    })
    print("[Inference Test Result]:", test_res)
