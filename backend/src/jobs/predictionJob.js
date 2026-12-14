const cron = require('node-cron');
const { Location } = require('../models');
const { runPredictionForLocation } = require('../services/predictionService');

const runPredictionJobNow = async () => {
  console.log('[Job: Prediction] Executing flood prediction inference cycle...');
  try {
    const locations = await Location.find({ active: true });
    await Promise.allSettled(
      locations.map((loc) =>
        runPredictionForLocation(loc.location_id).catch((predErr) => {
          console.error(`[Job: Prediction] Prediction failed for ${loc.location_id}:`, predErr.message);
        })
      )
    );
  } catch (err) {
    console.error('[Job: Prediction] Error executing prediction job:', err.message);
  }
};

const startPredictionJob = () => {
  // Cron schedule: Run hourly prediction pipeline
  cron.schedule('15 * * * *', async () => {
    await runPredictionJobNow();
  });
  console.log('[Job: Prediction] Scheduled (hourly at minute 15).');
};

module.exports = { startPredictionJob, runPredictionJobNow };
