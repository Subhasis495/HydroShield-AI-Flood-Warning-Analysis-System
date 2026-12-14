const test = require('node:test');
const assert = require('node:assert');
const { fetchHourlyWeather, fetchFloodDischarge } = require('../src/services/openMeteoService');

test('Open-Meteo Weather API fetches and normalizes hourly weather', async () => {
  // Gandhighat (Patna) coordinates
  const lat = 25.6207;
  const lon = 85.1764;
  const res = await fetchHourlyWeather('CWC_PATNA_001', lat, lon, 1);

  assert.strictEqual(res.success, true);
  assert.ok(res.observations.length > 0);
  const sample = res.observations[0];
  assert.strictEqual(sample.location_id, 'CWC_PATNA_001');
  assert.strictEqual(sample.source, 'OPEN_METEO_WEATHER');
  assert.ok(sample.timestamp instanceof Date);
  assert.ok(typeof sample.rainfall === 'number');
  assert.ok(sample.units);
  assert.strictEqual(sample.units.rainfall, 'mm');
});

test('Open-Meteo Flood API fetches and normalizes river discharge', async () => {
  const lat = 25.6207;
  const lon = 85.1764;
  const res = await fetchFloodDischarge('CWC_PATNA_001', lat, lon, 3);

  assert.strictEqual(res.success, true);
  assert.ok(res.observations.length > 0);
  const sample = res.observations[0];
  assert.strictEqual(sample.location_id, 'CWC_PATNA_001');
  assert.strictEqual(sample.source, 'OPEN_METEO_FLOOD');
  assert.ok(sample.timestamp instanceof Date);
  assert.ok(sample.discharge != null);
  assert.ok(typeof sample.discharge === 'number');
  assert.ok(sample.discharge_unit);
});

