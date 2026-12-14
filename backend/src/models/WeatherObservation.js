const mongoose = require('mongoose');

const weatherObservationSchema = new mongoose.Schema({
  location_id: { 
    type: String, 
    required: true, 
    index: true 
  },
  timestamp: { 
    type: Date, 
    required: true, 
    index: true 
  },
  rainfall: { 
    type: Number, 
    default: null,
    min: 0 
  },
  temperature: { 
    type: Number, 
    default: null 
  },
  humidity: { 
    type: Number, 
    default: null,
    min: 0,
    max: 100 
  },
  pressure: { 
    type: Number, 
    default: null 
  },
  wind_speed: { 
    type: Number, 
    default: null,
    min: 0 
  },
  units: {
    rainfall: { type: String, default: 'mm' },
    temperature: { type: String, default: '°C' },
    humidity: { type: String, default: '%' },
    pressure: { type: String, default: 'hPa' },
    wind_speed: { type: String, default: 'km/h' }
  },
  source: { 
    type: String, 
    required: true,
    index: true 
  },
  raw_reference: { 
    type: String,
    default: null 
  },
  created_at: { 
    type: Date, 
    default: Date.now 
  }
});

// Compound index to prevent duplicate observations and enable fast time-series queries
weatherObservationSchema.index({ location_id: 1, timestamp: -1 });
weatherObservationSchema.index({ location_id: 1, timestamp: 1, source: 1 }, { unique: true });

module.exports = mongoose.model('WeatherObservation', weatherObservationSchema);
