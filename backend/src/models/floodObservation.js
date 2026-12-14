// backend/src/models/floodObservation.js
// Mongoose schema for storing river‑discharge (flood) observations.
// All timestamps are stored in UTC.

const mongoose = require('mongoose');

const FloodObservationSchema = new mongoose.Schema(
  {
    location_id: { type: String, required: true, index: true },
    timestamp:    { type: Date,   required: true, index: true },
    river_discharge: { type: Number, required: false }, // m³/s, may be null if unavailable
    source:       { type: String, required: true, enum: ['OPEN_METEO_FLOOD'] },
    units:        { type: Map, of: String, default: { river_discharge: 'm³/s' } },
    raw_reference:{ type: String, required: true } // JSON string with endpoint & response code
  },
  { timestamps: true } // adds createdAt / updatedAt (UTC)
);

module.exports = mongoose.model('FloodObservation', FloodObservationSchema);