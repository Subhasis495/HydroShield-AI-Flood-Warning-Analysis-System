const cron = require('node-cron');
const { ingestFloodData } = require('../ingestion/floodJob');
const Location = require('../models/Location'); // assumes you have a locations collection

// Run every hour (adjust as needed)
cron.schedule('0 * * * *', async () => {
  const locations = await Location.find({}); // all registered sites
  for (const loc of locations) {
    await ingestFloodData({
      id: loc._id,
      latitude: loc.latitude,
      longitude: loc.longitude
    });
  }
});