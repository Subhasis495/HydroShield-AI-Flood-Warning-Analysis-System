const axios = require('axios');
const {
  OPEN_METEO_WEATHER_URL,
  OPEN_METEO_FLOOD_URL,
  OPEN_METEO_ARCHIVE_URL
} = require('../config/env');

/**
 * Helper to execute Axios requests with exponential backoff retries.
 */
const fetchWithRetry = async (url, options = {}, retries = 3, delay = 500) => {
  try {
    const response = await axios.get(url, { ...options, timeout: 15000 });
    return response.data;
  } catch (err) {
    if (retries <= 1) throw err;
    await new Promise((resolve) => setTimeout(resolve, delay));
    return fetchWithRetry(url, options, retries - 1, delay * 2);
  }
};

/**
 * Fetches hourly and current weather from Open-Meteo Weather API.
 * Spec URL: https://api.open-meteo.com/v1/forecast?latitude=22.5626&longitude=88.363&hourly=rain,temperature_2m&current=rain,temperature_2m&timezone=auto
 *
 * @param {string} locationId - Unique location identifier
 * @param {number} latitude - Target latitude
 * @param {number} longitude - Target longitude
 * @returns {Promise<Object>} Normalized weather observations and metadata
 */
const fetchHourlyWeather = async (locationId, latitude, longitude) => {
  const startTime = Date.now();
  const url = `${OPEN_METEO_WEATHER_URL}?latitude=${latitude}&longitude=${longitude}&hourly=rain,temperature_2m&current=rain,temperature_2m&timezone=auto`;

  try {
    const data = await fetchWithRetry(url);
    const hourly = data?.hourly;

    if (!hourly || !Array.isArray(hourly.time)) {
      throw new Error('Malformed response from Open-Meteo Weather API: missing hourly array.');
    }

    const units = {
      rainfall: data.hourly_units?.rain || 'mm',
      temperature: data.hourly_units?.temperature_2m || '°C',
      humidity: '%',
      pressure: 'hPa',
      wind_speed: 'km/h'
    };

    const observations = hourly.time.map((timeStr, i) => {
      const rainfallVal = hourly.rain?.[i] != null ? hourly.rain[i] : 0.0;
      return {
        location_id: locationId,
        timestamp: new Date(timeStr),
        rainfall: Number(rainfallVal.toFixed(2)),
        temperature: hourly.temperature_2m?.[i] != null ? Number(hourly.temperature_2m[i].toFixed(1)) : null,
        humidity: null,
        pressure: null,
        wind_speed: null,
        units,
        source: 'OPEN_METEO_WEATHER',
        raw_reference: url
      };
    });

    const currentObs = data.current ? {
      location_id: locationId,
      timestamp: new Date(data.current.time),
      rainfall: data.current.rain != null ? Number(data.current.rain.toFixed(2)) : 0.0,
      temperature: data.current.temperature_2m != null ? Number(data.current.temperature_2m.toFixed(1)) : null,
      humidity: null,
      pressure: null,
      wind_speed: null,
      units,
      source: 'OPEN_METEO_WEATHER',
      raw_reference: url
    } : observations[observations.length - 1];

    const duration = Date.now() - startTime;
    return {
      success: true,
      status: 'SUCCESS',
      count: observations.length,
      duration,
      latest: currentObs,
      observations
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    console.warn(`[openMeteoService] Weather fetch failed for ${locationId}: ${error.message}`);
    return {
      success: false,
      status: 'API_ERROR',
      error: error.message,
      duration,
      observations: []
    };
  }
};

/**
 * Fetches daily river discharge from Open-Meteo Flood API.
 * Spec URL: https://flood-api.open-meteo.com/v1/flood?latitude=22.5626&longitude=88.363&daily=river_discharge,river_discharge_max,river_discharge_min&models=forecast_v4&timezone=auto
 *
 * @param {string} locationId - Unique location identifier
 * @param {number} latitude - Target latitude
 * @param {number} longitude - Target longitude
 * @returns {Promise<Object>} Normalized river discharge observations
 */
const fetchFloodDischarge = async (locationId, latitude, longitude) => {
  const startTime = Date.now();
  const url = `${OPEN_METEO_FLOOD_URL}?latitude=${latitude}&longitude=${longitude}&daily=river_discharge,river_discharge_max,river_discharge_min&models=forecast_v4&timezone=auto`;

  try {
    const data = await fetchWithRetry(url);
    const daily = data?.daily;

    if (!daily || !Array.isArray(daily.time)) {
      throw new Error('Malformed response from Open-Meteo Flood API: missing daily array.');
    }

    const dischargeUnit = data.daily_units?.river_discharge || 'm³/s';

    const observations = daily.time.map((dateStr, i) => {
      const dischargeVal = daily.river_discharge?.[i] != null
        ? daily.river_discharge[i]
        : (daily.river_discharge_max?.[i] != null ? daily.river_discharge_max[i] : null);

      return {
        location_id: locationId,
        timestamp: new Date(dateStr),
        water_level: null,
        water_level_unit: 'm',
        discharge: dischargeVal != null ? Number(dischargeVal.toFixed(2)) : null,
        discharge_unit: dischargeUnit,
        discharge_max: daily.river_discharge_max?.[i] != null ? Number(daily.river_discharge_max[i].toFixed(2)) : null,
        discharge_min: daily.river_discharge_min?.[i] != null ? Number(daily.river_discharge_min[i].toFixed(2)) : null,
        danger_level: null,
        warning_level: null,
        source: 'OPEN_METEO_FLOOD',
        raw_reference: url
      };
    });

    const duration = Date.now() - startTime;
    return {
      success: true,
      status: 'SUCCESS',
      count: observations.length,
      duration,
      latest: observations[0],
      observations
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    console.warn(`[openMeteoService] Flood API fetch failed for ${locationId}: ${error.message}`);
    return {
      success: false,
      status: 'API_ERROR',
      error: error.message,
      duration,
      observations: []
    };
  }
};

/**
 * Fetches historical hourly weather from Open-Meteo Historical Archive API.
 * Spec URL: https://archive-api.open-meteo.com/v1/archive?latitude=22.5626&longitude=88.363&start_date=2026-11-01&end_date=2026-11-15&hourly=temperature_2m,rain&timezone=auto
 */
const fetchHistoricalWeather = async (locationId, latitude, longitude, startDate = '2026-11-01', endDate = '2026-11-15') => {
  const url = `${OPEN_METEO_ARCHIVE_URL}?latitude=${latitude}&longitude=${longitude}&start_date=${startDate}&end_date=${endDate}&hourly=temperature_2m,rain&timezone=auto`;
  return await fetchWithRetry(url);
};

/**
 * Fetches historical daily river discharge from Open-Meteo Flood API.
 */
const fetchHistoricalFlood = async (locationId, latitude, longitude, startDate = '2026-11-01', endDate = '2026-11-15') => {
  const url = `${OPEN_METEO_FLOOD_URL}?latitude=${latitude}&longitude=${longitude}&daily=river_discharge,river_discharge_max,river_discharge_min&models=forecast_v4&start_date=${startDate}&end_date=${endDate}&timezone=auto`;
  return await fetchWithRetry(url);
};

module.exports = {
  fetchHourlyWeather,
  fetchFloodDischarge,
  fetchHistoricalWeather,
  fetchHistoricalFlood
};
