const mongoose = require('mongoose');

const satelliteObservationSchema = new mongoose.Schema({
  location_id: { 
    type: String, 
    required: true, 
    index: true 
  },
  acquisition_time: { 
    type: Date, 
    required: true, 
    index: true 
  },
  satellite: { 
    type: String,
    default: null 
  },
  product_id: { 
    type: String,
    default: null 
  },
  dataset: { 
    type: String,
    default: null 
  },
  cloud_percentage: { 
    type: Number, 
    default: null,
    min: 0,
    max: 100 
  },
  spatial_reference: { 
    type: mongoose.Schema.Types.Mixed,
    default: null 
  },
  image_reference: { 
    type: String,
    default: null 
  },
  source: { 
    type: String, 
    required: true,
    index: true 
  },
  created_at: { 
    type: Date, 
    default: Date.now 
  }
});

satelliteObservationSchema.index({ location_id: 1, acquisition_time: -1 });
satelliteObservationSchema.index({ location_id: 1, acquisition_time: 1, source: 1 }, { unique: true });

module.exports = mongoose.model('SatelliteObservation', satelliteObservationSchema);

