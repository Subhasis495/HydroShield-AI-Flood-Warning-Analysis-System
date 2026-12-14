import unittest
from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient
from serving.app import app


def make_history(hours=100, base_level=47.0, step_level=0.0, rain=0.2):
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    rows = []
    for i in range(hours):
        ts = (now - timedelta(hours=hours - 1 - i)).isoformat()
        rows.append({
            "timestamp": ts,
            "river_level": base_level + i * step_level,
            "rainfall": rain,
            "temperature": 26.5,
            "humidity": 80.0,
        })
    return now, rows


class TestMLServing(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls._cm = TestClient(app)
        cls.client = cls._cm.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls._cm.__exit__(None, None, None)

    def test_health_and_model_loaded(self):
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "healthy")
        self.assertTrue(body["model_loaded"])
        self.assertIsNone(body["load_error"])

    def test_model_info(self):
        res = self.client.get("/model-info")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["model_loaded"])
        self.assertIsNotNone(body["model_config"])
        self.assertIsNotNone(body["evaluation_metrics"])

    def test_predict_normal_condition(self):
        now, history = make_history(hours=100, base_level=45.0, step_level=0.0, rain=0.0)
        res = self.client.post("/predict", json={
            "location_id": "CWC_PATNA_001",
            "history": history,
            "warning_level": 48.6,
            "danger_level": 49.6,
            "level_unit": "m",
            "as_of": now.isoformat(),
        })
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertFalse(body["degraded"])
        self.assertEqual(body["risk_level"], "LOW")
        self.assertGreaterEqual(body["flood_probability"], 0.0)
        self.assertLessEqual(body["flood_probability"], 1.0)
        self.assertEqual(len(body["latest_features"]), 14)

    def test_predict_rising_flood_condition(self):
        now, history = make_history(hours=100, base_level=48.2, step_level=0.02, rain=35.0)
        res = self.client.post("/predict", json={
            "location_id": "CWC_PATNA_001",
            "history": history,
            "warning_level": 48.6,
            "danger_level": 49.6,
            "level_unit": "m",
            "as_of": now.isoformat(),
        })
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertFalse(body["degraded"])
        self.assertIn(body["risk_level"], ("MODERATE", "HIGH", "CRITICAL"))
        self.assertGreaterEqual(body["flood_probability"], 0.3)

    def test_predict_insufficient_history_degrades_safely(self):
        now, history = make_history(hours=20, base_level=47.0, step_level=0.0, rain=1.0)
        res = self.client.post("/predict", json={
            "location_id": "CWC_PATNA_001",
            "history": history,
            "warning_level": 48.6,
            "danger_level": 49.6,
            "level_unit": "m",
            "as_of": now.isoformat(),
        })
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["degraded"])
        self.assertEqual(body["model_version"], "fallback_rule_based")

    def test_predict_unit_mismatch_degrades_safely(self):
        now, history = make_history(hours=100, base_level=47.0, step_level=0.0, rain=1.0)
        res = self.client.post("/predict", json={
            "location_id": "CWC_PATNA_001",
            "history": history,
            "level_unit": "m3/s",
            "as_of": now.isoformat(),
        })
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["degraded"])
        self.assertTrue(any("level_unit_mismatch" in r for r in body["degraded_reasons"]))

    def test_predict_legacy_flat_payload_does_not_422(self):
        res = self.client.post("/predict", json={
            "location_id": "CWC_PATNA_001",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "river_level": 47.85,
            "rainfall_1h": 2.0,
            "temperature": 26.0,
            "humidity": 75.0,
        })
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["degraded"])
        self.assertEqual(body["model_version"], "fallback_rule_based")


if __name__ == "__main__":
    unittest.main()
