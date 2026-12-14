const { fetchSatelliteMetadata } = require('../services/satelliteService');
const { SatelliteObservation, IngestionLog } = require('../models');

/**
 * Ingestion orchestrator for Earth Observation satellite metadata.
 * 
 * @param {string} locationId - Target location identifier
 * @param {number} latitude - Target latitude
 * @param {number} longitude - Target longitude
 * @returns {Promise<Object>} Ingestion outcome
 */
const ingestSatelliteData = async (locationId, latitude, longitude) => {
  const startedAt = new Date();
  console.log(`[Ingestion] Starting satellite metadata query for location: ${locationId}`);

  try {
    const result = await fetchSatelliteMetadata(locationId, latitude, longitude);

    if (!result.success || !result.data) {
      await IngestionLog.create({
        source: 'BHOONIDHI',
        job: 'satelliteIngestion',
        started_at: startedAt,
        completed_at: new Date(),
        status: result.status === 'UNCONFIGURED' ? 'PARTIAL' : 'FAILED',
        records_processed: 0,
        error_message: result.message,
        response_time_ms: result.duration || 0
      });

      return { success: false, status: result.status, message: result.message };
    }

    const record = await SatelliteObservation.findOneAndUpdate(
      { location_id: locationId, acquisition_time: result.data.acquisition_time, source: 'BHOONIDHI' },
      result.data,
      { upsert: true, new: true }
    );

    await IngestionLog.create({
      source: 'BHOONIDHI',
      job: 'satelliteIngestion',
      started_at: startedAt,
      completed_at: new Date(),
      status: 'SUCCESS',
      records_processed: 1,
      response_time_ms: result.duration || 0
    });

    console.log(`[Ingestion] Successfully stored Bhoonidhi scene metadata for ${locationId}`);
    return { success: true, record };

  } catch (error) {
    console.error(`[Ingestion] Satellite ingestion failed for ${locationId}:`, error.message);
    await IngestionLog.create({
      source: 'BHOONIDHI',
      job: 'satelliteIngestion',
      started_at: startedAt,
      completed_at: new Date(),
      status: 'FAILED',
      records_processed: 0,
      error_message: error.message
    });
    return { success: false, error: error.message };
  }
};

module.exports = { ingestSatelliteData };
