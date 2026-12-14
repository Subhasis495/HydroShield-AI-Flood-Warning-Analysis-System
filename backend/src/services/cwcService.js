const axios = require('axios');
const { CWC_API_BASE_URL } = require('../config/env');
const { fetchFloodDischarge } = require('./openMeteoService');
const { fetchNwicRiverLevel, fetchNwicRiverDischarge } = require('./nwicService');

/**
 * Fetches hydrological telemetry prioritizing:
 * 1. NWIC - National Water Data Portal (West Bengal / Subernarekha / Medinipur)
 * 2. CWC / AFF Portal REST Endpoint
 * 3. Open-Meteo Flood API (Copernicus GloFAS)
 *
 * @param {string} locationId - Internal location identifier
 * @param {string} stationId - CWC official station code (e.g. '029-MDG')
 * @param {number} [latitude] - Target latitude for Open-Meteo Flood API fallback
 * @param {number} [longitude] - Target longitude for Open-Meteo Flood API fallback
 * @param {string} [district] - Target district for NWIC query
 * @returns {Promise<Object>} Normalized RiverObservation payload
 */
const fetchRiverLevelData = async (locationId, stationId, latitude, longitude, district) => {
  const startTime = Date.now();

  // 1. Attempt NWIC National Water Data Portal
  try {
    const nwicResult = await fetchNwicRiverLevel(locationId, district);
    if (nwicResult.success && nwicResult.observations.length > 0) {
      return {
        success: true,
        status: 'SUCCESS',
        source: 'NWIC',
        message: 'Successfully fetched live river level telemetry from NWIC.',
        duration: Date.now() - startTime,
        data: nwicResult.latest,
        all_observations: nwicResult.observations
      };
    }
  } catch (nwicErr) {
    console.warn(`[cwcService] NWIC query failed (${nwicErr.message}). Continuing to fallback.`);
  }

  // 2. Attempt CWC / AFF portal
  try {
    const endpoint = `${CWC_API_BASE_URL}/api/station-hydrograph/${encodeURIComponent(stationId)}`;
    const response = await axios.get(endpoint, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'HydroShield-AI/1.0 (Academic Hydrological Research Project; CSE B.Tech)'
      },
      timeout: 6000
    });

    const payload = response.data;
    if (payload && typeof payload === 'object' && Object.keys(payload).length > 0) {
      const waterLevel = typeof payload.water_level === 'number' ? payload.water_level : Number(payload.stage_level || payload.current_level);
      if (!isNaN(waterLevel)) {
        return {
          success: true,
          status: 'SUCCESS',
          source: 'CWC',
          message: 'Successfully fetched live CWC river level telemetry.',
          duration: Date.now() - startTime,
          data: {
            location_id: locationId,
            timestamp: payload.observation_time ? new Date(payload.observation_time) : new Date(),
            water_level: waterLevel,
            water_level_unit: 'm',
            discharge: typeof payload.discharge === 'number' ? payload.discharge : (payload.discharge_cumecs ? Number(payload.discharge_cumecs) : null),
            discharge_unit: 'm3/s',
            danger_level: typeof payload.danger_level === 'number' ? payload.danger_level : (payload.dl ? Number(payload.dl) : null),
            warning_level: typeof payload.warning_level === 'number' ? payload.warning_level : (payload.wl ? Number(payload.wl) : null),
            source: 'CWC',
            station_id: stationId
          }
        };
      }
    }
  } catch (cwcErr) {
    console.warn(`[cwcService] CWC AFF portal call failed (${cwcErr.message}). Falling back to Open-Meteo Flood API.`);
  }

  // 3. Fall back to Open-Meteo Flood API (Copernicus GloFAS river discharge)
  if (latitude != null && longitude != null) {
    const floodRes = await fetchFloodDischarge(locationId, latitude, longitude);
    if (floodRes.success && floodRes.observations.length > 0) {
      return {
        success: true,
        status: 'SUCCESS',
        source: 'OPEN_METEO_FLOOD',
        message: 'Successfully fetched live river discharge from Open-Meteo Flood API (Copernicus GloFAS).',
        duration: Date.now() - startTime,
        data: floodRes.latest,
        all_observations: floodRes.observations
      };
    }
  }

  return {
    success: false,
    status: 'ALL_PROVIDERS_FAILED',
    message: 'Could not fetch river stage from NWIC, CWC, or Open-Meteo Flood API.',
    duration: Date.now() - startTime,
    data: null
  };
};

module.exports = { fetchRiverLevelData };
