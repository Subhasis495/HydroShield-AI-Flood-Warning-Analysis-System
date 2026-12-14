const mongoose = require('mongoose');

const floodEventSchema = new mongoose.Schema({
  location_id: { 
    type: String, 
    required: true, 
    index: true 
  },
  start_time: { 
    type: Date, 
    required: true, 
    index: true 
  },
  end_time: { 
    type: Date,
    default: null 
  },
  severity: { 
    type: String, 
    enum: ['MINOR', 'MODERATE', 'SEVERE', 'EXTREME'],
    default: 'MODERATE'
  },
  label: { 
    type: Number, 
    default: 1 
  },
  source: { 
    type: String, 
    required: true 
  },
  evidence_reference: { 
    type: String, 
    required: true 
  },
  created_at: { 
    type: Date, 
    default: Date.now 
  }
});

floodEventSchema.index({ location_id: 1, start_time: -1 });

module.exports = mongoose.model('FloodEvent', floodEventSchema);

