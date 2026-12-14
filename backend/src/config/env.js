require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  MONGODB_URI: process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/hydroshield',
  ML_API_URL: process.env.ML_API_URL || process.env.ML_SERVICE_URL || 'http://localhost:8000',
  
  // WeatherAPI.com Configuration
  WEATHER_API_KEY: process.env.WEATHER_API_KEY || '',
  WEATHER_API_BASE_URL: process.env.WEATHER_API_BASE_URL || 'https://api.weatherapi.com/v1',
  DEFAULT_LATITUDE: parseFloat(process.env.DEFAULT_LATITUDE || '22.42'),
  DEFAULT_LONGITUDE: parseFloat(process.env.DEFAULT_LONGITUDE || '87.32'),

  // Open-Meteo Suite
  OPEN_METEO_WEATHER_URL: process.env.OPEN_METEO_WEATHER_URL || 'https://api.open-meteo.com/v1/forecast',
  OPEN_METEO_FLOOD_URL: process.env.OPEN_METEO_FLOOD_URL || 'https://flood-api.open-meteo.com/v1/flood',
  OPEN_METEO_ARCHIVE_URL: process.env.OPEN_METEO_ARCHIVE_URL || 'https://archive-api.open-meteo.com/v1/archive',

  // NWIC - National Water Data Portal Configuration
  NWIC_BASE_URL: process.env.NWIC_BASE_URL || 'https://nwdp.nwic.gov.in',
  NWIC_API_BASE_URL: process.env.NWIC_API_BASE_URL || 'https://nwdp.nwic.gov.in/api/3/action/datastore_search',
  NWIC_RIVER_DISCHARGE_RESOURCE_ID: process.env.NWIC_RIVER_DISCHARGE_RESOURCE_ID || 'dbd97ee8-e3de-4fe7-a2be-0283387f5e02',
  NWIC_RIVER_DISCHARGE_DISTRICT: process.env.NWIC_RIVER_DISCHARGE_DISTRICT || 'MEDINIPUR',
  NWIC_RIVER_LEVEL_RESOURCE_ID: process.env.NWIC_RIVER_LEVEL_RESOURCE_ID || '8f85a8d1-4fe7-454b-8350-0578f23ff71c',
  NWIC_RIVER_LEVEL_DISTRICT: process.env.NWIC_RIVER_LEVEL_DISTRICT || 'MEDINIPUR',
  NWIC_RAINFALL_RESOURCE_ID: process.env.NWIC_RAINFALL_RESOURCE_ID || '9438125e-a2ab-4e0e-9065-9ae17b158791',
  NWIC_RAINFALL_DISTRICT: process.env.NWIC_RAINFALL_DISTRICT || 'West Medinipur',
  NWIC_STATE: process.env.NWIC_STATE || 'West Bengal',
  NWIC_AGENCY: process.env.NWIC_AGENCY || 'West Bengal-Surface Water (Bengal-SW)',
  NWIC_API_LIMIT: parseInt(process.env.NWIC_API_LIMIT || '100', 10),
  NWIC_API_TIMEOUT: parseInt(process.env.NWIC_API_TIMEOUT || '30000', 10),

  // CWC Legacy / Portal Fallback
  CWC_API_BASE_URL: process.env.CWC_API_BASE_URL || 'https://aff.india-water.gov.in',

  // Earth Observation & Resend Alerts
  BHOONIDHI_API_KEY: process.env.BHOONIDHI_API_KEY || '',
  BHOONIDHI_API_BASE_URL: process.env.BHOONIDHI_API_BASE_URL || 'https://bhoonidhi.nrsc.gov.in/bhoonidhi-api',
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  ALERT_FROM_EMAIL: process.env.ALERT_FROM_EMAIL || 'alerts@hydroshield.ai',
  ALERT_RECIPIENT_EMAIL: process.env.ALERT_RECIPIENT_EMAIL || '',
  HIGH_RISK_THRESHOLD: parseFloat(process.env.HIGH_RISK_THRESHOLD || '0.60'),
  CRITICAL_RISK_THRESHOLD: parseFloat(process.env.CRITICAL_RISK_THRESHOLD || '0.85'),
  ALERT_COOLDOWN_HOURS: parseInt(process.env.ALERT_COOLDOWN_HOURS || '3', 10),

  // Authentication (JWT)
  JWT_SECRET: process.env.JWT_SECRET || 'hydroshield_dev_fallback_secret_change_in_prod',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',

  // Cloudinary (Profile Images)
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || ''
};
