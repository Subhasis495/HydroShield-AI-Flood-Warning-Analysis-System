// backend/src/routes/floodRoutes.js
const express = require('express');
const router = express.Router();
const FloodObservation = require('../models/floodObservation');

// GET /api/flood/:locationId?start=ISO&end=ISO
router.get('/:locationId', async (req, res) => {
  const { locationId } = req.params;
  const { start, end } = req.query;
  const filter = { location_id: locationId };
  if (start) filter.timestamp = { $gte: new Date(start) };
  if (end)   filter.timestamp = { ...(filter.timestamp||{}), $lte: new Date(end) };
  const obs = await FloodObservation.find(filter).sort({ timestamp: 1 });
  res.json({ success:true, data:obs });
});

module.exports = router;