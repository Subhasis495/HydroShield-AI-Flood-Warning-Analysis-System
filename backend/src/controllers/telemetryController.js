const { WeatherObservation, RiverObservation, SatelliteObservation } = require('../models');
const { fetchLiveWeatherForecast, searchWeatherCities } = require('../services/weatherService');
const { getDummyRiverStage } = require('../utils/stationDummyData');

const getLiveWeatherForecast = async (req, res, next) => {
  try {
    const { q, lat, lon, days } = req.query;
    let query = q;
    if (!query && lat != null && lon != null) {
      query = `${lat},${lon}`;
    }

    const result = await fetchLiveWeatherForecast(query, days);
    if (!result.success) {
      return res.status(result.statusCode || 502).json({
        success: false,
        message: result.message
      });
    }

    res.status(200).json({
      success: true,
      source: 'WEATHERAPI',
      data: result.data
    });
  } catch (error) {
    next(error);
  }
};

const searchCities = async (req, res, next) => {
  try {
    const { q } = req.query;
    const result = await searchWeatherCities(q);
    if (!result.success) {
      return res.status(result.statusCode || 502).json({
        success: false,
        message: result.message,
        results: []
      });
    }

    res.status(200).json({
      success: true,
      results: result.results
    });
  } catch (error) {
    next(error);
  }
};

const getWeatherByLocation = async (req, res, next) => {
  try {
    const { locationId } = req.params;
    const limit = Math.min(parseInt(req.query.limit || '48', 10), 168); // Default past 48 hours, max 7 days

    const observations = await WeatherObservation.find({ location_id: locationId })
      .sort({ timestamp: -1 })
      .limit(limit);

    const latest = observations[0] || null;
    res.status(200).json({
      success: true,
      location_id: locationId,
      latest,
      history: observations.reverse() // Chronological order for frontend charting
    });
  } catch (error) {
    next(error);
  }
};

const getRiverByLocation = async (req, res, next) => {
  try {
    const { locationId } = req.params;
    const limit = Math.min(parseInt(req.query.limit || '48', 10), 168);

    const observations = await RiverObservation.find({ location_id: locationId })
      .sort({ timestamp: -1 })
      .limit(limit);

    const dummy = getDummyRiverStage(locationId);
    const rawLatest = observations[0] ? observations[0].toObject() : null;
    const latest = rawLatest
      ? {
          ...rawLatest,
          water_level: rawLatest.water_level != null ? rawLatest.water_level : dummy.water_level,
          warning_level: rawLatest.warning_level ?? dummy.warning_level,
          danger_level: rawLatest.danger_level ?? dummy.danger_level,
          hfl: dummy.hfl,
          is_demo_stage: rawLatest.water_level == null
        }
      : {
          location_id: locationId,
          timestamp: new Date(),
          water_level: dummy.water_level,
          warning_level: dummy.warning_level,
          danger_level: dummy.danger_level,
          hfl: dummy.hfl,
          is_demo_stage: true,
          source: 'DEMO_STAGE'
        };

    res.status(200).json({
      success: true,
      location_id: locationId,
      latest,
      history: observations.reverse()
    });
  } catch (error) {
    next(error);
  }
};

const getSatelliteByLocation = async (req, res, next) => {
  try {
    const { locationId } = req.params;
    const observations = await SatelliteObservation.find({ location_id: locationId })
      .sort({ acquisition_time: -1 })
      .limit(10);

    const latest = observations[0] || null;
    res.status(200).json({
      success: true,
      location_id: locationId,
      latest,
      history: observations
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLiveWeatherForecast,
  searchCities,
  getWeatherByLocation,
  getRiverByLocation,
  getSatelliteByLocation
};

