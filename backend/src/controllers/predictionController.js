const { Prediction, Location, RiverObservation } = require('../models');
const { runPredictionForLocation } = require('../services/predictionService');
const { evaluateAndDispatchAlert, getInAppAlertsForUser } = require('../services/alertService');
const { getDummyRiverStage } = require('../utils/stationDummyData');

const getLatestPrediction = async (req, res, next) => {
  try {
    const { locationId } = req.params;
    let latest = await Prediction.findOne({ location_id: locationId }).sort({ prediction_time: -1 });

    // If no prediction exists yet, generate one on-the-fly
    if (!latest) {
      try {
        latest = await runPredictionForLocation(locationId);
      } catch (err) {
        console.warn(`[predictionController] Live prediction failed, returning empty: ${err.message}`);
      }
    }

    if (!latest) {
      return res.status(404).json({
        success: false,
        message: `No prediction data available for location '${locationId}'.`
      });
    }

    res.status(200).json({
      success: true,
      data: latest
    });
  } catch (error) {
    next(error);
  }
};

const getPredictionHistory = async (req, res, next) => {
  try {
    const { locationId } = req.params;
    const limit = Math.min(parseInt(req.query.limit || '48', 10), 168);

    const history = await Prediction.find({ location_id: locationId })
      .sort({ prediction_time: -1 })
      .limit(limit);

    res.status(200).json({
      success: true,
      location_id: locationId,
      count: history.length,
      data: history.reverse() // Chronological order for frontend charts
    });
  } catch (error) {
    next(error);
  }
};

const getRiskMap = async (req, res, next) => {
  try {
    const locations = await Location.find({ active: true });

    const markers = await Promise.all(locations.map(async (loc) => {
      const pred = await Prediction.findOne({ location_id: loc.location_id }).sort({ prediction_time: -1 });
      const river = await RiverObservation.findOne({ location_id: loc.location_id }).sort({ timestamp: -1 });
      const dummy = getDummyRiverStage(loc.location_id);

      const waterLevel = river?.water_level != null ? river.water_level : dummy.water_level;
      const warningLevel = river?.warning_level ?? dummy.warning_level;
      const dangerLevel = river?.danger_level ?? dummy.danger_level;
      const isDemoStage = river?.water_level == null;

      let prob = pred ? pred.flood_probability : 0.05;
      let risk = pred ? pred.risk_level : 'LOW';

      // Reflect stage breach in risk region when water level crosses warning/danger thresholds
      if (waterLevel >= dangerLevel && risk !== 'CRITICAL') {
        risk = 'CRITICAL';
        prob = Math.max(prob, 0.91);
      } else if (waterLevel >= warningLevel && (risk === 'LOW' || risk === 'MODERATE')) {
        risk = 'HIGH';
        prob = Math.max(prob, 0.68);
      }

      const riskRadiusMap = {
        CRITICAL: 28000,
        HIGH: 18000,
        MODERATE: 10000,
        LOW: 0
      };

      return {
        location_id: loc.location_id,
        name: loc.name,
        state: loc.state,
        district: loc.district,
        river_name: loc.river_name,
        latitude: loc.latitude,
        longitude: loc.longitude,
        flood_probability: prob,
        risk_level: risk,
        risk_radius_m: riskRadiusMap[risk] || 0,
        horizon_hours: pred?.horizon_hours || 6,
        water_level: waterLevel,
        is_demo_stage: isDemoStage,
        discharge: river?.discharge || null,
        discharge_unit: river?.discharge_unit || 'm3/s',
        warning_level: warningLevel,
        danger_level: dangerLevel,
        hfl: dummy.hfl,
        timestamp: pred?.prediction_time || loc.updated_at
      };
    }));

    res.status(200).json({
      success: true,
      count: markers.length,
      data: markers
    });
  } catch (error) {
    next(error);
  }
};

const triggerFloodAlert = async (req, res, next) => {
  try {
    const { locationId } = req.params;
    const location = await Location.findOne({ location_id: locationId });
    if (!location) {
      return res.status(404).json({ success: false, message: `Location '${locationId}' not found.` });
    }

    const dummy = getDummyRiverStage(locationId);
    const river = await RiverObservation.findOne({ location_id: locationId }).sort({ timestamp: -1 });
    const waterLevel = river?.water_level != null ? river.water_level : dummy.water_level;
    const warningLevel = river?.warning_level ?? dummy.warning_level;
    const dangerLevel = river?.danger_level ?? dummy.danger_level;

    const isCritical = waterLevel >= dangerLevel;
    const riskLevel = isCritical ? 'CRITICAL' : 'HIGH';
    const prob = isCritical ? 0.92 : 0.74;

    const prediction = await Prediction.create({
      location_id: locationId,
      prediction_time: new Date(),
      horizon_hours: 6,
      flood_probability: prob,
      risk_level: riskLevel,
      model_version: 'hydroshield_alert_trigger_v1',
      rainfall_summary: { current: 18.5, accum_6h: 54.0, accum_24h: 112.0 },
      river_summary: {
        current_level: waterLevel,
        warning_level: warningLevel,
        danger_level: dangerLevel,
        current_discharge: river?.discharge ?? null,
        discharge_unit: river?.discharge_unit || 'm3/s',
        trend: 'RISING'
      }
    });

    const alertResult = await evaluateAndDispatchAlert(prediction, location, { bypassCooldown: true });

    res.status(200).json({
      success: true,
      prediction,
      alert: alertResult
    });
  } catch (error) {
    next(error);
  }
};

const getInAppAlerts = async (req, res, next) => {
  try {
    const result = await getInAppAlertsForUser(req.user);
    res.status(200).json({
      success: true,
      enabled: result.enabled,
      count: result.alerts.length,
      alerts: result.alerts
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLatestPrediction,
  getPredictionHistory,
  getRiskMap,
  triggerFloodAlert,
  getInAppAlerts
};

