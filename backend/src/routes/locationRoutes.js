const express = require('express');
const router = express.Router();
const { getLocations, getLocationById } = require('../controllers/locationController');

router.get('/', getLocations);
router.get('/:locationId', getLocationById);

module.exports = router;

