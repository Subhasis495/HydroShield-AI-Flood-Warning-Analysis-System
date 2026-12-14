const mongoose = require('mongoose');

const riverObservationSchema = new mongoose.Schema({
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
  water_level: { 
    type: Number, 
    default: null 
  },
  water_level_unit: {
    type: String,
    default: 'm'
  },
  discharge: { 
    type: Number, 
    default: null 
  },
  discharge_unit: {
    type: String,
    default: 'm3/s'
  },
  danger_level: { 
    type: Number, 
    default: null 
  },
  warning_level: { 
    type: Number, 
    default: null 
  },
  source: { 
    type: String, 
    required: true,
    index: true 
  },
  station_id: { 
    type: String,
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

riverObservationSchema.index({ location_id: 1, timestamp: -1 });
riverObservationSchema.index({ location_id: 1, timestamp: 1, source: 1 }, { unique: true });

module.exports = mongoose.model('RiverObservation', riverObservationSchema);
