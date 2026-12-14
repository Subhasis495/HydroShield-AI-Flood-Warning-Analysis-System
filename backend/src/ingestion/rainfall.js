const { fetchWeatherData } = require('../services/weatherService');
const { WeatherObservation, IngestionLog } = require('../models');

/**
 * Ingestion orchestrator for meteorological observations with Open-Meteo & IMD support.
 * 
 * @param {string} locationId - Target location identifier
 * @param {string|number} stationId - IMD station identifier or district code
 * @param {number} [latitude] - Latitude for Open-Meteo fallback
 * @param {number} [longitude] - Longitude for Open-Meteo fallback
 * @returns {Promise<Object>} Ingestion outcome
 */
const ingestRainfallData = async (locationId, stationId, latitude, longitude) => {
  const startedAt = new Date();
  console.log(`[Ingestion] Starting weather/rainfall ingestion for location: ${locationId}`);

  try {
    const result = await fetchWeatherData(locationId, stationId, latitude, longitude);

    if (!result.success || !result.data) {
      await IngestionLog.create({
        source: result.source || 'WEATHER_API',
        job: 'weatherIngestion',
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
      latestRecord = await WeatherObservation.findOneAndUpdate(
        { location_id: locationId, timestamp: obs.timestamp, source: obs.source },
        obs,
        { upsert: true, new: true }
      );
      upsertedCount++;
    }

    await IngestionLog.create({
      source: result.source || 'OPEN_METEO_WEATHER',
      job: 'weatherIngestion',
      started_at: startedAt,
      completed_at: new Date(),
      status: 'SUCCESS',
      records_processed: upsertedCount,
      response_time_ms: result.duration || 0
    });

    console.log(`[Ingestion] Ingested ${upsertedCount} observations from ${result.source} for ${locationId}`);
    return { success: true, count: upsertedCount, record: latestRecord };

  } catch (error) {
    console.error(`[Ingestion] Weather ingestion failed for ${locationId}:`, error.message);
    await IngestionLog.create({
      source: 'OPEN_METEO_WEATHER',
      job: 'weatherIngestion',
      started_at: startedAt,
      completed_at: new Date(),
      status: 'FAILED',
      records_processed: 0,
      error_message: error.message
    });
    return { success: false, error: error.message };
  }
};

module.exports = { ingestRainfallData };
