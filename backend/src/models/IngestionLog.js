const mongoose = require('mongoose');

const ingestionLogSchema = new mongoose.Schema({
  source: { 
    type: String, 
    required: true,
    index: true 
  },
  job: { 
    type: String, 
    required: true,
    index: true 
  },
  started_at: { 
    type: Date, 
    required: true 
  },
  completed_at: { 
    type: Date,
    default: null 
  },
  status: { 
    type: String, 
    enum: ['SUCCESS', 'PARTIAL', 'FAILED'], 
    required: true 
  },
  records_processed: { 
    type: Number, 
    default: 0 
  },
  error_message: { 
    type: String,
    default: null 
  },
  response_time_ms: { 
    type: Number,
    default: null 
  },
  created_at: { 
    type: Date, 
    default: Date.now 
  }
});

ingestionLogSchema.index({ source: 1, started_at: -1 });

module.exports = mongoose.model('IngestionLog', ingestionLogSchema);

