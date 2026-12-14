// Flood Data Ingestion Job
// Uses Open-Meteo Flood API to fetch river discharge data and stores in MongoDB.

const { fetchRiverDischarge } = require('../services/openMeteoFloodService');
const FloodObservation = require('../models/floodObservation'); // Assuming a Mongoose model defined
const logger = require('../utils/logger'); // Simple logging utility

/**
 * Ingest flood data for a specific location.
 * @param {Object} location - { id: string, latitude: number, longitude: number }
 */
const ingestFloodData = async (location) => {
  try {
    const result = await fetchRiverDischarge(location.id, location.latitude, location.longitude);
    if (!result.success) {
      logger.warn(`[floodJob] Failed to fetch data for ${location.id}: ${result.message}`);
      return { status: 'FAILED', details: result.message };
    }

    // Persist each observation
    const observations = result.data.observations;
    for (const obs of observations) {
      const doc = new FloodObservation({
        location_id: location.id,
        timestamp: obs.timestamp,
        river_discharge: obs.river_discharge,
        source: result.source,
        raw_reference: result.data.raw_reference,
        units: result.data.units
      });
      await doc.save();
    }
    logger.info(`[floodJob] Stored ${observations.length} flood observations for ${location.id}`);
    return { status: 'SUCCESS', count: observations.length };
  } catch (err) {
    logger.error(`[floodJob] Unexpected error for ${location.id}: ${err.message}`);
    return { status: 'ERROR', details: err.message };
  }
};

module.exports = { ingestFloodData };

