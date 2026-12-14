const mongoose = require('mongoose');
const { IngestionLog } = require('../models');

const getHealth = (req, res) => {
  const dbState = mongoose.connection.readyState;
  const states = { 0: 'DISCONNECTED', 1: 'CONNECTED', 2: 'CONNECTING', 3: 'DISCONNECTING' };

  res.status(200).json({
    status: 'HEALTHY',
    service: 'HydroShield AI Backend Engine',
    uptime_seconds: Math.floor(process.uptime()),
    database: {
      status: states[dbState] || 'UNKNOWN',
      connected: dbState === 1
    },
    timestamp_utc: new Date().toISOString()
  });
};

const getIngestionStatus = async (req, res, next) => {
  try {
    const recentLogs = await IngestionLog.find({
      source: { $ne: 'BHOONIDHI' },
      job: { $ne: 'satelliteIngestion' }
    })
      .sort({ started_at: -1 })
      .limit(30);

    const sources = ['WEATHERAPI', 'OPEN_METEO_WEATHER', 'NWIC', 'CWC', 'OPEN_METEO_FLOOD'];
    const summary = {};

    for (const src of sources) {
      const latest = await IngestionLog.findOne({ source: src }).sort({ started_at: -1 });
      summary[src] = {
        last_run: latest ? latest.started_at : null,
        status: latest ? latest.status : 'NO_DATA',
        records_processed: latest ? latest.records_processed : 0,
        error: latest?.error_message || null
      };
    }

    res.status(200).json({
      success: true,
      summary,
      recent_logs: recentLogs
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getHealth,
  getIngestionStatus
};

