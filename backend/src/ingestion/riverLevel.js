const { fetchRiverLevelData } = require('../services/cwcService');
const { RiverObservation, IngestionLog } = require('../models');

/**
 * Ingestion orchestrator for river telemetry (CWC stage and Open-Meteo Flood discharge).
 * 
 * @param {string} locationId - Target location identifier
 * @param {string} stationId - CWC official station code
 * @param {number} [latitude] - Latitude for Open-Meteo Flood API
 * @param {number} [longitude] - Longitude for Open-Meteo Flood API
 * @returns {Promise<Object>} Ingestion outcome
 */
const ingestRiverLevelData = async (locationId, stationId, latitude, longitude, district) => {
  const startedAt = new Date();
  console.log(`[Ingestion] Starting river telemetry ingestion for location: ${locationId} (station: ${stationId})`);

  try {
    const result = await fetchRiverLevelData(locationId, stationId, latitude, longitude, district);

    if (!result.success || !result.data) {
      await IngestionLog.create({
        source: result.source || 'RIVER_API',
        job: 'riverIngestion',
        started_at: startedAt,
        completed_at: new Date(),
        status: result.status === 'ALL_PROVIDERS_FAILED' ? 'FAILED' : 'PARTIAL',
        records_processed: 0,
        error_message: result.message,
        response_time_ms: result.duration || 0
      });

      return { success: false, status: result.status, message: result.message };
    }

    const obsList = result.all_observations && result.all_observations.length > 0
      ? result.all_observations
      : [result.data];

    let upsertedCount = 0;
    let latestRecord = null;

    for (const obs of obsList) {
      latestRecord = await RiverObservation.findOneAndUpdate(
        { location_id: locationId, timestamp: obs.timestamp, source: obs.source },
        obs,
        { upsert: true, new: true }
      );
      upsertedCount++;
    }

    await IngestionLog.create({
      source: result.source || 'OPEN_METEO_FLOOD',
      job: 'riverIngestion',
      started_at: startedAt,
      completed_at: new Date(),
      status: 'SUCCESS',
      records_processed: upsertedCount,
      response_time_ms: result.duration || 0
    });

    console.log(`[Ingestion] Ingested ${upsertedCount} observations from ${result.source} for ${locationId}`);
    return { success: true, count: upsertedCount, record: latestRecord };

  } catch (error) {
    console.error(`[Ingestion] River telemetry ingestion failed for ${locationId}:`, error.message);
    await IngestionLog.create({
      source: 'OPEN_METEO_FLOOD',
      job: 'riverIngestion',
      started_at: startedAt,
      completed_at: new Date(),
      status: 'FAILED',
      records_processed: 0,
      error_message: error.message
    });
    return { success: false, error: error.message };
  }
};

module.exports = { ingestRiverLevelData };