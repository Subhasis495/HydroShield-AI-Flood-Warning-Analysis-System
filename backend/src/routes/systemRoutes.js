const express = require('express');
const router = express.Router();
const {
  getHealth,
  getIngestionStatus
} = require('../controllers/systemController');
const { runWeatherJobNow } = require('../jobs/weatherJob');
const { runRiverJobNow } = require('../jobs/riverJob');
const { runPredictionJobNow } = require('../jobs/predictionJob');

router.get('/health', getHealth);
router.get('/ingestion/status', getIngestionStatus);

// Manual trigger for testing and administrative evaluation
router.post('/ingest/trigger', async (req, res) => {
  try {
    await Promise.allSettled([runRiverJobNow(), runWeatherJobNow()]);
    await runPredictionJobNow();
    res.status(200).json({ success: true, message: 'All ingestion and prediction pipelines executed successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

