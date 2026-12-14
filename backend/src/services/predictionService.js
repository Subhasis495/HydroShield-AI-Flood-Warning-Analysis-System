const axios = require('axios');
const { ML_API_URL } = require('../config/env');
const { Prediction, Location, RiverObservation, WeatherObservation } = require('../models');
const { evaluateAndDispatchAlert } = require('./alertService');

/**
 * Invokes the FastAPI ML microservice to get a 6-hour flood prediction,
 * stores the prediction in MongoDB, and triggers emergency alert dispatch if required.
 * Supports both CWC river stages and Open-Meteo river discharge metrics.
 * 
 * @param {string} locationId - Target location identifier
 * @returns {Promise<Object>} The persisted Prediction document
 */
const runPredictionForLocation = async (locationId) => {
  const location = await Location.findOne({ location_id: locationId });
  if (!location) {
    throw new Error(`Location '${locationId}' not found in database.`);
  }

  // Retrieve recent observations (up to 120 hours for ML 72h lookback + 24h sequence)
  const recentRiver = await RiverObservation.find({ location_id: locationId })
    .sort({ timestamp: -1 })
    .limit(120);
  const recentWeather = await WeatherObservation.find({ location_id: locationId })
    .sort({ timestamp: -1 })
    .limit(120);

  const latestRiver = recentRiver[0] || null;
  const currentWeather = recentWeather[0] || null;
  const currentRainfall = currentWeather?.rainfall || 0;
  
  // Compute accumulated rainfall over available recent observations
  const rainfall6h = recentWeather.slice(0, 6).reduce((sum, w) => sum + (w.rainfall || 0), 0);
  const rainfall24h = recentWeather.slice(0, 24).reduce((sum, w) => sum + (w.rainfall || 0), 0);

  // Compute river stage/discharge change
  let riverChange1h = 0;
  let dischargeChange1h = 0;
  let trend = 'UNKNOWN';

  if (recentRiver.length >= 2) {
    if (recentRiver[0].water_level != null && recentRiver[1].water_level != null) {
      riverChange1h = Number((recentRiver[0].water_level - recentRiver[1].water_level).toFixed(2));
      if (riverChange1h > 0.05) trend = 'RISING';
      else if (riverChange1h < -0.05) trend = 'FALLING';
      else trend = 'STEADY';
    } else if (recentRiver[0].discharge != null && recentRiver[1].discharge != null) {
      dischargeChange1h = Number((recentRiver[0].discharge - recentRiver[1].discharge).toFixed(2));
      if (dischargeChange1h > 50) trend = 'RISING';
      else if (dischargeChange1h < -50) trend = 'FALLING';
      else trend = 'STEADY';
    }
  }

  // Merge river & weather observations into ML serving v2.0 `history` array
  const historyMap = new Map();
  for (const w of recentWeather) {
    const key = new Date(w.timestamp).toISOString();
    historyMap.set(key, {
      timestamp: key,
      river_level: null,
      rainfall: w.rainfall ?? null,
      temperature: w.temperature ?? null,
      humidity: w.humidity ?? null
    });
  }
  for (const r of recentRiver) {
    const key = new Date(r.timestamp).toISOString();
    const existing = historyMap.get(key) || {
      timestamp: key,
      river_level: null,
      rainfall: null,
      temperature: null,
      humidity: null
    };
    existing.river_level = r.water_level ?? null;
    historyMap.set(key, existing);
  }

  const history = Array.from(historyMap.values()).sort(
    (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
  );

  if (history.length === 0) {
    history.push({
      timestamp: new Date().toISOString(),
      river_level: latestRiver?.water_level ?? null,
      rainfall: currentRainfall,
      temperature: currentWeather?.temperature ?? 25.0,
      humidity: currentWeather?.humidity ?? 70.0
    });
  }

  const mlPayload = {
    location_id: locationId,
    history,
    warning_level: latestRiver?.warning_level || null,
    danger_level: latestRiver?.danger_level || null,
    level_unit: 'm',
    as_of: new Date().toISOString()
  };

  let mlResponse;
  try {
    const headers = process.env.ML_API_KEY ? { 'X-API-Key': process.env.ML_API_KEY } : {};
    const res = await axios.post(`${ML_API_URL}/predict`, mlPayload, { headers, timeout: 8000 });
    mlResponse = res.data;
  } catch (err) {
    console.warn(`[predictionService] ML service call to ${ML_API_URL}/predict failed: ${err.message}`);
    // Deterministic fallback heuristic
    const water = latestRiver?.water_level != null ? latestRiver.water_level : 0;
    const discharge = latestRiver?.discharge != null ? latestRiver.discharge : 0;
    const danger = latestRiver?.danger_level || null;
    let prob = 0.05;
    let risk = 'LOW';

    if (danger && water >= danger) {
      prob = 0.95;
      risk = 'CRITICAL';
    } else if (danger && water >= (latestRiver?.warning_level || danger * 0.95)) {
      prob = 0.70;
      risk = 'HIGH';
    } else if (discharge > 8500) {
      // Historical peak monsoon discharge threshold for Gandhighat/Patna
      prob = 0.85;
      risk = 'CRITICAL';
    } else if (discharge > 7000) {
      prob = 0.65;
      risk = 'HIGH';
    } else if (rainfall6h > 40) {
      prob = 0.45;
      risk = 'MODERATE';
    }

    mlResponse = {
      location_id: locationId,
      prediction_time: new Date().toISOString(),
      horizon_hours: 6,
      flood_probability: prob,
      risk_level: risk,
      model_version: 'fallback_heuristic_v1 (ML service offline)'
    };
  }

  // Create and save Prediction record in MongoDB
  const predictionRecord = await Prediction.create({
    location_id: locationId,
    prediction_time: mlResponse.prediction_time ? new Date(mlResponse.prediction_time) : new Date(),
    horizon_hours: mlResponse.horizon_hours || 6,
    flood_probability: mlResponse.flood_probability,
    risk_level: mlResponse.risk_level,
    model_version: mlResponse.model_version || 'unknown',
    rainfall_summary: {
      current: currentRainfall,
      accum_6h: Number(rainfall6h.toFixed(2)),
      accum_24h: Number(rainfall24h.toFixed(2))
    },
    river_summary: {
      current_level: latestRiver ? latestRiver.water_level : null,
      warning_level: latestRiver ? latestRiver.warning_level : null,
      danger_level: latestRiver ? latestRiver.danger_level : null,
      current_discharge: latestRiver?.discharge != null ? latestRiver.discharge : null,
      discharge_unit: latestRiver?.discharge_unit || 'm3/s',
      trend
    }
  });

  // Evaluate emergency alert condition
  try {
    await evaluateAndDispatchAlert(predictionRecord, location);
  } catch (alertErr) {
    console.error(`[predictionService] Alert evaluation error: ${alertErr.message}`);
  }

  return predictionRecord;
};

module.exports = { runPredictionForLocation };
