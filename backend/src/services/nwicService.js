const axios = require('axios');
const {
  NWIC_API_BASE_URL,
  NWIC_RIVER_DISCHARGE_RESOURCE_ID,
  NWIC_RIVER_DISCHARGE_DISTRICT,
  NWIC_RIVER_LEVEL_RESOURCE_ID,
  NWIC_RIVER_LEVEL_DISTRICT,
  NWIC_RAINFALL_RESOURCE_ID,
  NWIC_RAINFALL_DISTRICT,
  NWIC_STATE,
  NWIC_AGENCY,
  NWIC_API_LIMIT,
  NWIC_API_TIMEOUT
} = require('../config/env');

/**
 * Generic query method for the National Water Data Portal (NWIC) CKAN Datastore API.
 */
const queryNwicDatastore = async (resourceId, filters = {}, limit = NWIC_API_LIMIT) => {
  const params = {
    resource_id: resourceId,
    filters: JSON.stringify(filters),
    limit
  };

  const response = await axios.get(NWIC_API_BASE_URL, {
    params,
    timeout: NWIC_API_TIMEOUT,
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'HydroShield-AI/1.0 (Hydrological Telemetry Engine)'
    }
  });

  return response.data;
};

/**
 * Helper to parse Date from NWIC "Data Acquisition Time" formats (e.g. "01-01-2026 00:00" or ISO)
 */
const parseNwicDate = (dateStr) => {
  if (!dateStr) return new Date();
  // If DD-MM-YYYY HH:mm
  const parts = String(dateStr).match(/^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  if (parts) {
    const [, day, month, year, hour = '00', min = '00'] = parts;
    return new Date(`${year}-${month}-${day}T${hour}:${min}:00.000Z`);
  }
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
};

/**
 * Fetches River Discharge Telemetry from NWIC (West Bengal - Surface Water).
 */
const fetchNwicRiverDischarge = async (locationId, district = NWIC_RIVER_DISCHARGE_DISTRICT) => {
  const startTime = Date.now();
  try {
    const filters = {
      State: NWIC_STATE,
      District: district,
      Agency: NWIC_AGENCY
    };

    const data = await queryNwicDatastore(NWIC_RIVER_DISCHARGE_RESOURCE_ID, filters);
    const records = data?.result?.records || [];

    if (records.length === 0) {
      return { success: false, status: 'NO_DATA', records: [] };
    }

    const observations = records.map((r) => {
      const rawVal = r['Telemetry Hourly River Water Discharge (m3/sec)'] || r.Discharge || r.Value || r.discharge || r.river_discharge;
      const val = parseFloat(rawVal);
      const timeField = r['Data Acquisition Time'] || r.Date || r.Timestamp;
      return {
        location_id: locationId,
        timestamp: parseNwicDate(timeField),
        discharge: isNaN(val) ? null : Number(val.toFixed(2)),
        discharge_unit: 'm3/s',
        station_id: r.Station || r.Station_Code || r.Station_Name || null,
        source: 'NWIC_DISCHARGE'
      };
    });

    return {
      success: true,
      status: 'SUCCESS',
      source: 'NWIC',
      duration: Date.now() - startTime,
      latest: observations[0],
      observations
    };
  } catch (err) {
    console.warn(`[nwicService] River Discharge fetch failed: ${err.message}`);
    return { success: false, status: 'NWIC_ERROR', message: err.message, observations: [] };
  }
};

/**
 * Fetches River Water Level Telemetry from NWIC (Subernarekha / West Bengal).
 */
const fetchNwicRiverLevel = async (locationId, district = NWIC_RIVER_LEVEL_DISTRICT) => {
  const startTime = Date.now();
  try {
    const filters = {
      State: NWIC_STATE,
      District: district,
      Agency: NWIC_AGENCY
    };

    const data = await queryNwicDatastore(NWIC_RIVER_LEVEL_RESOURCE_ID, filters);
    const records = data?.result?.records || [];

    if (records.length === 0) {
      return { success: false, status: 'NO_DATA', records: [] };
    }

    const observations = records.map((r) => {
      const rawVal = r['River Water Level Telemetry Hourly (meter)'] || r.Water_Level || r.Stage || r.Value || r.water_level;
      const val = parseFloat(rawVal);
      const timeField = r['Data Acquisition Time'] || r.Date || r.Timestamp;
      return {
        location_id: locationId,
        timestamp: parseNwicDate(timeField),
        water_level: isNaN(val) ? null : Number(val.toFixed(2)),
        water_level_unit: 'm',
        danger_level: r.Danger_Level ? parseFloat(r.Danger_Level) : 49.6,
        warning_level: r.Warning_Level ? parseFloat(r.Warning_Level) : 48.6,
        station_id: r.Station || r.Station_Code || r.Station_Name || null,
        source: 'NWIC_RIVER_LEVEL'
      };
    });

    return {
      success: true,
      status: 'SUCCESS',
      source: 'NWIC',
      duration: Date.now() - startTime,
      latest: observations[0],
      observations
    };
  } catch (err) {
    console.warn(`[nwicService] River Level fetch failed: ${err.message}`);
    return { success: false, status: 'NWIC_ERROR', message: err.message, observations: [] };
  }
};

/**
 * Fetches Rainfall Telemetry from NWIC (West Bengal / West Medinipur).
 */
const fetchNwicRainfall = async (locationId, district = NWIC_RAINFALL_DISTRICT) => {
  const startTime = Date.now();
  try {
    const filters = {
      State: NWIC_STATE,
      District: district,
      Agency: NWIC_AGENCY
    };

    const data = await queryNwicDatastore(NWIC_RAINFALL_RESOURCE_ID, filters);
    const records = data?.result?.records || [];

    if (records.length === 0) {
      return { success: false, status: 'NO_DATA', records: [] };
    }

    const observations = records.map((r) => {
      const rawVal = r['Telemetry Hourly Rainfall (mm)'] || r.Rainfall || r.Rain || r.Value || r.rainfall;
      const val = parseFloat(rawVal);
      const timeField = r['Data Acquisition Time'] || r.Date || r.Timestamp;
      return {
        location_id: locationId,
        timestamp: parseNwicDate(timeField),
        rainfall: isNaN(val) ? 0.0 : Number(val.toFixed(2)),
        units: { rainfall: 'mm' },
        station_id: r.Station || r.Station_Code || r.Station_Name || null,
        source: 'NWIC_RAINFALL'
      };
    });

    return {
      success: true,
      status: 'SUCCESS',
      source: 'NWIC',
      duration: Date.now() - startTime,
      latest: observations[0],
      observations
    };
  } catch (err) {
    console.warn(`[nwicService] Rainfall fetch failed: ${err.message}`);
    return { success: false, status: 'NWIC_ERROR', message: err.message, observations: [] };
  }
};

module.exports = {
  fetchNwicRiverDischarge,
  fetchNwicRiverLevel,
  fetchNwicRainfall,
  queryNwicDatastore
};
