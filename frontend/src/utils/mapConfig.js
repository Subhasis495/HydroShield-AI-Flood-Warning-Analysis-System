/**
 * Helper to get the active map tile configuration and attribution.
 * Supports:
 * - Direct Mapbox token (VITE_MAPBOX_TOKEN or VITE_MAP_API_KEY)
 * - MapTiler key (VITE_MAPTILER_API_KEY)
 * - Stadia Maps key (VITE_STADIA_API_KEY)
 * - Geoapify key (VITE_GEOAPIFY_API_KEY)
 * - Custom Tile URL template (VITE_MAP_TILE_URL)
 * - Default Open-source CartoDB Dark Matter / OpenStreetMap tiles (no key needed)
 */

export const getMapTileConfig = () => {
  const customUrl = import.meta.env.VITE_MAP_TILE_URL;
  const apiKey = import.meta.env.VITE_MAP_API_KEY || '';
  const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN || (apiKey.startsWith('pk.') ? apiKey : '');
  const maptilerKey = import.meta.env.VITE_MAPTILER_API_KEY;
  const stadiaKey = import.meta.env.VITE_STADIA_API_KEY;
  const geoapifyKey = import.meta.env.VITE_GEOAPIFY_API_KEY;

  if (customUrl) {
    return {
      url: customUrl.replace('{apiKey}', apiKey),
      attribution: '&copy; Custom Map Tiles | HydroShield AI'
    };
  }

  // 1. Mapbox (if token provided)
  if (mapboxToken) {
    return {
      url: `https://api.mapbox.com/styles/v1/mapbox/dark-v11/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`,
      attribution: '&copy; <a href="https://www.mapbox.com/">Mapbox</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    };
  }

  // 2. MapTiler (if key provided)
  if (maptilerKey) {
    return {
      url: `https://api.maptiler.com/maps/ch-swisstopo-lbm-dark/{z}/{x}/{y}.png?key=${maptilerKey}`,
      attribution: '&copy; <a href="https://www.maptiler.com/">MapTiler</a>'
    };
  }

  // 3. Stadia Maps (if key provided)
  if (stadiaKey) {
    return {
      url: `https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png?api_key=${stadiaKey}`,
      attribution: '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a>'
    };
  }

  // 4. Geoapify (if key provided)
  if (geoapifyKey) {
    return {
      url: `https://maps.geoapify.com/v1/tile/dark-matter-purple-roads/{z}/{x}/{y}.png?apiKey=${geoapifyKey}`,
      attribution: 'Powered by <a href="https://www.geoapify.com/" target="_blank">Geoapify</a>'
    };
  }

  // 5. Default Public High-Reliability Dark Tiles (CartoDB Dark Matter / OSM)
  return {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | CWC Telemetry'
  };
};

