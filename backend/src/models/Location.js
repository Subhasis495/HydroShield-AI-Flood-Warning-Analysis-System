const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema({
  location_id: { 
    type: String, 
    required: true, 
    unique: true, 
    index: true,
    trim: true
  },
  name: { 
    type: String, 
    required: true,
    trim: true 
  },
  state: { 
    type: String, 
    required: true,
    trim: true 
  },
  district: { 
    type: String, 
    required: true,
    trim: true 
  },
  latitude: { 
    type: Number, 
    required: true,
    min: -90,
    max: 90
  },
  longitude: { 
    type: Number, 
    required: true,
    min: -180,
    max: 180
  },
  river_name: { 
    type: String,
    trim: true 
  },
  station_id: { 
    type: String,
    trim: true 
  },
  active: { 
    type: Boolean, 
    default: true,
    index: true
  }
}, { 
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } 
});

locationSchema.index({ latitude: 1, longitude: 1 });

module.exports = mongoose.model('Location', locationSchema);
