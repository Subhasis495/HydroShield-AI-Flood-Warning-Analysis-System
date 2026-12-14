// Open-Meteo Flood API Service
// Docs: https://open-meteo.com/en/docs/flood-api
// Provides river discharge data for a given location (latitude, longitude).

const axios = require('axios');

/**
 * Fetch hourly river discharge (flood) data from Open-Meteo Flood API.
 *
 * @param {string} locationId - Internal location identifier used by our system.
 * @param {number} latitude  - Latitude of the target location.
 * @param {number} longitude - Longitude of the target location.
 * @param {number} [hours=6] - Number of past hours to retrieve (default 6).
 * @returns {Promise<Object>} Normalized flood observation payload.
 */
const fetchRiverDischarge = async (locationId, latitude, longitude, hours = 6) => {
  const startTime = Date.now();

  // Open-Meteo Flood endpoint expects latitude, longitude and optionally past days/hours.
  const endpoint = `https://flood-api.open-meteo.com/v1/flood?latitude=${latitude}&longitude=${longitude}&hourly=river_discharge`;
  try {
    const response = await axios.get(endpoint, { timeout: 8000 });
    const data = response.data;
    // The API returns an object with hourly.time and hourly.river_discharge arrays.
    const times = data?.hourly?.time || [];
    const discharges = data?.hourly?.river_discharge || [];

    // Keep only the most recent `hours` entries.
    const recent = [];
    for (let i = times.length - 1; i >= 0 && recent.length < hours; i--) {
      recent.unshift({
        timestamp: new Date(times[i]),
        river_discharge: discharges[i] != null ? Number(discharges[i]) : null
      });
    }

    const normalized = {
      location_id: locationId,
      observations: recent,
      units: { river_discharge: 'm³/s' },
      source: 'OPEN_METEO_FLOOD',
      raw_reference: JSON.stringify({ endpoint, response_code: response.status })
    };

    return {
      success: true,
      status: 'SUCCESS',
      source: 'OPEN_METEO_FLOOD',
      message: 'Fetched river discharge from Open-Meteo Flood API.',
      duration: Date.now() - startTime,
      data: normalized
    };
  } catch (err) {
    console.warn(`[openMeteoFloodService] Failed to fetch flood data: ${err.message}`);
    return {
      success: false,
      status: 'PROVIDER_ERROR',
      message: err.message,
      duration: Date.now() - startTime,
      data: null
    };
  }
};

module.exports = { fetchRiverDischarge };

