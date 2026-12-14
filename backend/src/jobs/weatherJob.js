const cron = require('node-cron');
const { Location } = require('../models');
const { ingestRainfallData } = require('../ingestion/rainfall');

const runWeatherJobNow = async () => {
  console.log('[Job: Weather] Executing weather ingestion cycle...');
  try {
    const locations = await Location.find({ active: true });
    await Promise.allSettled(
      locations.map((loc) =>
        ingestRainfallData(loc.location_id, loc.district || loc.location_id, loc.latitude, loc.longitude)
      )
    );
  } catch (err) {
    console.error('[Job: Weather] Error executing weather job:', err.message);
  }
};

const startWeatherJob = () => {
  // Cron schedule: Run every 30 minutes
  cron.schedule('*/30 * * * *', async () => {
    await runWeatherJobNow();
  });
  console.log('[Job: Weather] Scheduled (every 30 mins).');
};

module.exports = { startWeatherJob, runWeatherJobNow };
