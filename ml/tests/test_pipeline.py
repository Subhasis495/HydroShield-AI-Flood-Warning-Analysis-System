import os
import unittest
import numpy as np
import pandas as pd
from data_pipeline.feature_engineering import compute_features, FEATURE_COLUMNS
from inference.predict import FloodPredictor

class TestMLPipeline(unittest.TestCase):
    def setUp(self):
        # Sample synthetic 48-hour dataframe
        dates = pd.date_range('2023-08-01', periods=48, freq='1h', tz='UTC')
        self.df = pd.DataFrame({
            'timestamp': dates,
            'location_id': 'TEST_LOC',
            'water_level': np.linspace(46.0, 49.0, 48),
            'warning_level': 48.6,
            'danger_level': 49.6,
            'rainfall': np.random.exponential(1.5, 48),
            'temperature': np.full(48, 27.5),
            'humidity': np.full(48, 80.0)
        })

    def test_feature_engineering_columns(self):
        featured = compute_features(self.df)
        for col in FEATURE_COLUMNS:
            self.assertIn(col, featured.columns, f"Feature column {col} missing from computed features")
        self.assertEqual(len(featured), len(self.df))

    def test_predictor_inference(self):
        predictor = FloodPredictor(artifacts_dir='models/artifacts')
        sample_input = {
            'location_id': 'TEST_STATION',
            'river_level': 49.2,
            'danger_level': 49.6,
            'warning_level': 48.6,
            'rainfall_1h': 22.0,
            'rainfall_6h': 65.0,
            'rainfall_24h': 110.0,
            'river_level_change_1h': 0.35,
            'river_level_change_3h': 0.85
        }
        res = predictor.predict(sample_input)
        self.assertEqual(res['location_id'], 'TEST_STATION')
        self.assertEqual(res['horizon_hours'], 6)
        self.assertGreaterEqual(res['flood_probability'], 0.0)
        self.assertLessEqual(res['flood_probability'], 1.0)
        self.assertIn(res['risk_level'], ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'])

if __name__ == '__main__':
    unittest.main()

