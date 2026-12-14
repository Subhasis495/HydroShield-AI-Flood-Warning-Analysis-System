const express = require('express');
const router = express.Router();
const { protectRoutes } = require('../middleware/auth');
const {
  getLatestPrediction,
  getPredictionHistory,
  getRiskMap,
  triggerFloodAlert,
  getInAppAlerts
} = require('../controllers/predictionController');

router.get('/predictions/:locationId/latest', getLatestPrediction);
router.get('/predictions/:locationId/history', getPredictionHistory);
router.post('/predictions/:locationId/trigger-alert', triggerFloodAlert);
router.get('/risk-map', getRiskMap);
router.get('/alerts/in-app', protectRoutes, getInAppAlerts);

module.exports = router;

