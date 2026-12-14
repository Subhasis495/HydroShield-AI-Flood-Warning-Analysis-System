const cron = require('node-cron');
const { Location } = require('../models');
const { ingestSatelliteData } = require('../ingestion/satellite');

const runSatelliteJobNow = async () => {
  console.log('[Job: Satellite] Executing satellite metadata query cycle...');
  try {
    const locations = await Location.find({ active: true });
    for (const loc of locations) {
      await ingestSatelliteData(loc.location_id, loc.latitude, loc.longitude);
    }
  } catch (err) {
    console.error('[Job: Satellite] Error executing satellite job:', err.message);
  }
};

const startSatelliteJob = () => {
  // Cron schedule: Run every 6 hours
  cron.schedule('0 */6 * * *', async () => {
    await runSatelliteJobNow();
  });
  console.log('[Job: Satellite] Scheduled (every 6 hours).');
};

module.exports = { startSatelliteJob, runSatelliteJobNow };
