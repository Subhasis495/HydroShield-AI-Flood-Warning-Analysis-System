const express = require('express');
const cors = require('cors');
const { PORT, NODE_ENV } = require('./config/env');
const connectDB = require('./config/db');

// Route imports
const locationRoutes = require('./routes/locationRoutes');
const telemetryRoutes = require('./routes/telemetryRoutes');
const predictionRoutes = require('./routes/predictionRoutes');
const systemRoutes = require('./routes/systemRoutes');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');

// Job orchestrators
const { startWeatherJob } = require('./jobs/weatherJob');
const { startRiverJob } = require('./jobs/riverJob');
const { startPredictionJob } = require('./jobs/predictionJob');
const { seedLocationsIfEmpty } = require('./controllers/locationController');

const app = express();

// Security & Parsing Middleware
app.use(cors({
  origin: (origin, callback) => callback(null, true),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'token']
}));
app.use(express.json({ limit: '5mb' }));

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api', telemetryRoutes);
app.use('/api', predictionRoutes);
app.use('/api', systemRoutes);

// Root & Healthcheck
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'ONLINE',
    project: 'HydroShield AI — Flood Prediction & Hydrological Monitoring System',
    documentation: '/docs',
    endpoints: {
      health: '/api/health',
      locations: '/api/locations',
      risk_map: '/api/risk-map',
      ingestion_status: '/api/ingestion/status',
      weather_forecast: '/api/weather/forecast',
      weather_search: '/api/weather/search'
    }
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'ENDPOINT_NOT_FOUND',
    message: `Resource '${req.originalUrl}' does not exist on this server.`
  });
});

// Centralized Error Handler
app.use((err, req, res, next) => {
  console.error(`[Server Error] ${err.message}`);
  const statusCode = err.status || 500;
  res.status(statusCode).json({
    success: false,
    error: err.name || 'INTERNAL_SERVER_ERROR',
    message: NODE_ENV === 'production' ? 'An unexpected error occurred.' : err.message
  });
});

// Initialization
const startServer = async () => {
  try {
    await connectDB();
    await seedLocationsIfEmpty();

    // Start background cron jobs in non-test environments
    if (NODE_ENV !== 'test') {
      startRiverJob();
      startWeatherJob();
      startPredictionJob();
    }

    if (process.env.NODE_ENV !== 'test') {
      app.listen(PORT, () => {
        console.log(`[HydroShield Backend] Server running on http://localhost:${PORT}`);
        console.log(`[HydroShield Backend] Environment: ${NODE_ENV}`);
      });
    }
  } catch (error) {
    console.error(`[Server Fatal Error] Failed to initialize: ${error.message}`);
  }
};

const floodRoutes = require('./routes/floodRoutes');
app.use('/api/flood', floodRoutes);

startServer();

module.exports = app;
