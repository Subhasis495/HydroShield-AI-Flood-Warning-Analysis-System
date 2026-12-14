const axios = require('axios');
const { BHOONIDHI_API_KEY, BHOONIDHI_API_BASE_URL } = require('../config/env');

/**
 * Queries Earth Observation satellite metadata from the NRSC / ISRO Bhoonidhi Open API.
 * Reference: https://bhoonidhi.nrsc.gov.in/bhoonidhi-api/
 * 
 * @param {string} locationId - Internal location identifier
 * @param {number} latitude - Target latitude
 * @param {number} longitude - Target longitude
 * @returns {Promise<Object>} Normalized SatelliteObservation metadata or status error
 */
const fetchSatelliteMetadata = async (locationId, latitude, longitude) => {
  if (!BHOONIDHI_API_KEY) {
    return {
      success: false,
      status: 'UNCONFIGURED',
      message: 'BHOONIDHI_API_KEY is not configured in environment variables. Satellite product catalog query is inactive.',
      data: null
    };
  }

  const startTime = Date.now();
  try {
    // Official Bhoonidhi catalog search endpoint with spatial bounding box
    const endpoint = `${BHOONIDHI_API_BASE_URL}/search`;
    const delta = 0.25; // ~25km bounding window
    const bbox = [longitude - delta, latitude - delta, longitude + delta, latitude + delta];

    const response = await axios.post(endpoint, {
      bbox,
      datasets: ['SENTINEL-1', 'RISAT-1A', 'RESOURCESAT-2A'],
      max_results: 1
    }, {
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${BHOONIDHI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    const duration = Date.now() - startTime;
    const payload = response.data;
    const products = payload?.results || payload?.features || [];

    if (!Array.isArray(products) || products.length === 0) {
      return {
        success: false,
        status: 'NO_SCENES_FOUND',
        message: 'No recent satellite overpasses found in the specified spatial bounding window.',
        duration,
        data: null
      };
    }

    const scene = products[0];
    const properties = scene.properties || scene;

    const normalized = {
      location_id: locationId,
      acquisition_time: properties.acquisition_date ? new Date(properties.acquisition_date) : new Date(),
      satellite: properties.satellite || properties.platform || 'Sentinel-1A SAR',
      product_id: properties.product_id || properties.identifier || String(scene.id || 'N/A'),
      dataset: properties.dataset || 'SAR_GRD',
      cloud_percentage: typeof properties.cloud_cover === 'number' ? properties.cloud_cover : null,
      spatial_reference: scene.geometry || { type: 'Point', coordinates: [longitude, latitude] },
      image_reference: properties.thumbnail_url || properties.download_url || null,
      source: 'BHOONIDHI'
    };

    return {
      success: true,
      status: 'SUCCESS',
      message: 'Successfully retrieved satellite scene metadata from Bhoonidhi.',
      duration,
      data: normalized
    };

  } catch (error) {
    const duration = Date.now() - startTime;
    const isNetworkError = !error.response;
    const statusCode = error.response ? error.response.status : null;
    const errorMessage = isNetworkError ? error.message : `HTTP ${statusCode}: ${error.response.statusText || error.message}`;

    console.warn(`[satelliteService] Bhoonidhi API query failed: ${errorMessage}`);

    return {
      success: false,
      status: 'API_ERROR',
      statusCode,
      message: `Bhoonidhi API error: ${errorMessage}`,
      duration,
      data: null
    };
  }
};

module.exports = { fetchSatelliteMetadata };
