const express = require('express');
const router = express.Router();
const {
  getLiveWeatherForecast,
  searchCities,
  getWeatherByLocation,
  getRiverByLocation,
  getSatelliteByLocation
} = require('../controllers/telemetryController');

// Live WeatherAPI.com interactive forecast & city autocomplete (must precede /weather/:locationId)
router.get('/weather/forecast', getLiveWeatherForecast);
router.get('/weather/search', searchCities);

router.get('/weather/:locationId', getWeatherByLocation);
router.get('/river/:locationId', getRiverByLocation);
router.get('/satellite/:locationId', getSatelliteByLocation);

module.exports = router;

