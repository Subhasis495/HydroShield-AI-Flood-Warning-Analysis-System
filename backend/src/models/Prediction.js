const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema({
  location_id: { 
    type: String, 
    required: true, 
    index: true 
  },
  prediction_time: { 
    type: Date, 
    required: true, 
    index: true 
  },
  horizon_hours: { 
    type: Number, 
    default: 6,
    required: true 
  },
  flood_probability: { 
    type: Number, 
    required: true,
    min: 0.0,
    max: 1.0 
  },
  risk_level: { 
    type: String, 
    enum: ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'], 
    required: true 
  },
  model_version: { 
    type: String, 
    required: true 
  },
  rainfall_summary: {
    current: { type: Number, default: 0 },
    accum_6h: { type: Number, default: 0 },
    accum_24h: { type: Number, default: 0 }
  },
  river_summary: {
    current_level: { type: Number, default: null },
    warning_level: { type: Number, default: null },
    danger_level: { type: Number, default: null },
    current_discharge: { type: Number, default: null },
    discharge_unit: { type: String, default: 'm3/s' },
    trend: { type: String, enum: ['RISING', 'FALLING', 'STEADY', 'UNKNOWN'], default: 'UNKNOWN' }
  },
  created_at: { 
    type: Date, 
    default: Date.now 
  }
});

predictionSchema.index({ location_id: 1, prediction_time: -1 });

module.exports = mongoose.model('Prediction', predictionSchema);
