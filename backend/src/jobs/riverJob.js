const cron = require('node-cron');
const { Location } = require('../models');
const { ingestRiverLevelData } = require('../ingestion/riverLevel');

const runRiverJobNow = async () => {
  console.log('[Job: River] Executing river telemetry ingestion cycle...');
  try {
    const locations = await Location.find({ active: true });
    await Promise.allSettled(
      locations.map((loc) =>
        ingestRiverLevelData(loc.location_id, loc.station_id || loc.location_id, loc.latitude, loc.longitude, loc.district)
      )
    );
  } catch (err) {
    console.error('[Job: River] Error executing river job:', err.message);
  }
};

const startRiverJob = () => {
  // Cron schedule: Run every 60 minutes
  cron.schedule('0 * * * *', async () => {
    await runRiverJobNow();
  });
  console.log('[Job: River] Scheduled (every 60 mins).');
};

module.exports = { startRiverJob, runRiverJobNow };
