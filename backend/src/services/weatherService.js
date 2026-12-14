const axios = require('axios');
const {
  WEATHER_API_KEY,
  WEATHER_API_BASE_URL,
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE
} = require('../config/env');
const { fetchHourlyWeather } = require('./openMeteoService');

/**
 * Fetches real-time and forecast meteorological observations from WeatherAPI.com,
 * with graceful fallback to Open-Meteo Weather API.
 * Docs: https://www.weatherapi.com/docs/
 *
 * @param {string} locationId - Internal location identifier
 * @param {string|number} [stationOrDistrict] - Station or district query
 * @param {number} [latitude] - Latitude (defaults to config default: 22.42)
 * @param {number} [longitude] - Longitude (defaults to config default: 87.32)
 * @returns {Promise<Object>} Normalized WeatherObservation payload
 */
const fetchWeatherData = async (locationId, stationOrDistrict, latitude, longitude) => {
  const startTime = Date.now();
  const lat = latitude != null ? latitude : DEFAULT_LATITUDE;
  const lon = longitude != null ? longitude : DEFAULT_LONGITUDE;

  // 1. Primary: WeatherAPI.com (if key configured)
  if (WEATHER_API_KEY) {
    try {
      const query = `${lat},${lon}`;
      const endpoint = `${WEATHER_API_BASE_URL}/forecast.json?key=${WEATHER_API_KEY}&q=${query}&days=2&aqi=no&alerts=no`;

      const response = await axios.get(endpoint, {
        headers: { 'Accept': 'application/json' },
        timeout: 10000
      });

      const payload = response.data;
      if (payload && payload.current) {
        const current = payload.current;
        const forecastDay = payload.forecast?.forecastday?.[0];
        const hourlyHours = forecastDay?.hour || [];

        const normalizedLatest = {
          location_id: locationId,
          timestamp: current.last_updated_epoch ? new Date(current.last_updated_epoch * 1000) : new Date(),
          rainfall: typeof current.precip_mm === 'number' ? current.precip_mm : 0.0,
          temperature: typeof current.temp_c === 'number' ? current.temp_c : null,
          humidity: typeof current.humidity === 'number' ? current.humidity : null,
          pressure: typeof current.pressure_mb === 'number' ? current.pressure_mb : null,
          wind_speed: typeof current.wind_kph === 'number' ? current.wind_kph : null,
          condition: current.condition?.text || 'Clear',
          condition_icon: current.condition?.icon || null,
          units: {
            rainfall: 'mm',
            temperature: '°C',
            humidity: '%',
            pressure: 'hPa',
            wind_speed: 'km/h'
          },
          source: 'WEATHERAPI',
          raw_reference: `${WEATHER_API_BASE_URL}/forecast.json?q=${query}`
        };

        // Map hourly forecast array for time-series / charting
        const allObservations = hourlyHours.map((h) => ({
          location_id: locationId,
          timestamp: new Date(h.time_epoch * 1000),
          rainfall: typeof h.precip_mm === 'number' ? h.precip_mm : 0.0,
          temperature: typeof h.temp_c === 'number' ? h.temp_c : null,
          humidity: typeof h.humidity === 'number' ? h.humidity : null,
          pressure: typeof h.pressure_mb === 'number' ? h.pressure_mb : null,
          wind_speed: typeof h.wind_kph === 'number' ? h.wind_kph : null,
          condition: h.condition?.text || 'Clear',
          units: normalizedLatest.units,
          source: 'WEATHERAPI',
          raw_reference: `${WEATHER_API_BASE_URL}/forecast.json?q=${query}`
        }));

        return {
          success: true,
          status: 'SUCCESS',
          source: 'WEATHERAPI',
          message: 'Successfully fetched live weather observation from WeatherAPI.com.',
          duration: Date.now() - startTime,
          data: normalizedLatest,
          all_observations: allObservations.length > 0 ? allObservations : [normalizedLatest]
        };
      }
    } catch (apiErr) {
      console.warn(`[weatherService] WeatherAPI.com unavailable (${apiErr.message}). Falling back to Open-Meteo Weather API.`);
    }
  }

  // 2. Fall back to Open-Meteo Weather API
  if (lat != null && lon != null) {
    const openMeteoResult = await fetchHourlyWeather(locationId, lat, lon);
    if (openMeteoResult.success && openMeteoResult.observations.length > 0) {
      return {
        success: true,
        status: 'SUCCESS',
        source: 'OPEN_METEO_WEATHER',
        message: 'Successfully fetched live weather from Open-Meteo Weather API.',
        duration: Date.now() - startTime,
        data: openMeteoResult.latest,
        all_observations: openMeteoResult.observations
      };
    }
  }

  return {
    success: false,
    status: 'ALL_PROVIDERS_FAILED',
    message: 'Could not fetch weather data from WeatherAPI.com or Open-Meteo.',
    duration: Date.now() - startTime,
    data: null
  };
};

/**
 * Fetches interactive live weather, hourly forecast, and multi-day forecast from WeatherAPI.com.
 * Supports city names, postal codes, or "lat,lon" coordinates.
 *
 * @param {string} [query] - City name or "lat,lon" (defaults to DEFAULT_LATITUDE,DEFAULT_LONGITUDE)
 * @param {number} [days=3] - Number of forecast days (1-7)
 * @returns {Promise<Object>} Full normalized WeatherAPI forecast payload
 */
const fetchLiveWeatherForecast = async (query, days = 3) => {
  if (!WEATHER_API_KEY) {
    return {
      success: false,
      statusCode: 503,
      message: 'WeatherAPI key is not configured on the server.'
    };
  }

  const targetQuery = (query && String(query).trim()) || `${DEFAULT_LATITUDE},${DEFAULT_LONGITUDE}`;
  const forecastDays = Math.min(Math.max(parseInt(days, 10) || 3, 1), 7);

  try {
    const response = await axios.get(`${WEATHER_API_BASE_URL}/forecast.json`, {
      params: {
        key: WEATHER_API_KEY,
        q: targetQuery,
        days: forecastDays,
        aqi: 'yes',
        alerts: 'yes'
      },
      headers: { Accept: 'application/json' },
      timeout: 10000
    });

    const payload = response.data;
    if (!payload || !payload.location || !payload.current) {
      return {
        success: false,
        statusCode: 502,
        message: 'Malformed response received from WeatherAPI.com.'
      };
    }

    return {
      success: true,
      data: {
        location: payload.location,
        current: payload.current,
        forecast: payload.forecast?.forecastday || [],
        alerts: payload.alerts?.alert || []
      }
    };
  } catch (error) {
    const statusCode = error.response?.status || 503;
    const apiMessage = error.response?.data?.error?.message || error.message || 'WeatherAPI request failed';
    console.warn(`[weatherService] Live forecast error (${statusCode}): ${apiMessage}`);
    return {
      success: false,
      statusCode: statusCode === 400 ? 404 : statusCode,
      message: apiMessage
    };
  }
};

/**
 * Searches matching cities/locations globally via WeatherAPI.com Search/Autocomplete API.
 *
 * @param {string} query - Search query string
 * @returns {Promise<Object>} List of matching city objects
 */
const searchWeatherCities = async (query) => {
  if (!WEATHER_API_KEY) {
    return {
      success: false,
      statusCode: 503,
      message: 'WeatherAPI key is not configured on the server.',
      results: []
    };
  }

  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) {
    return { success: true, results: [] };
  }

  try {
    const response = await axios.get(`${WEATHER_API_BASE_URL}/search.json`, {
      params: {
        key: WEATHER_API_KEY,
        q: cleanQuery
      },
      headers: { Accept: 'application/json' },
      timeout: 8000
    });

    const items = Array.isArray(response.data) ? response.data : [];
    return {
      success: true,
      results: items.map((item) => ({
        id: item.id,
        name: item.name,
        region: item.region,
        country: item.country,
        lat: item.lat,
        lon: item.lon,
        url: item.url
      }))
    };
  } catch (error) {
    const statusCode = error.response?.status || 503;
    const apiMessage = error.response?.data?.error?.message || error.message || 'City search failed';
    console.warn(`[weatherService] City search error (${statusCode}): ${apiMessage}`);
    return {
      success: false,
      statusCode,
      message: apiMessage,
      results: []
    };
  }
};

module.exports = {
  fetchWeatherData,
  fetchLiveWeatherForecast,
  searchWeatherCities
};
