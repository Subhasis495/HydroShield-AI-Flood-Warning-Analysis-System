const test = require('node:test');
const assert = require('node:assert');
const { fetchWeatherData } = require('../src/services/weatherService');
const { fetchNwicRainfall, fetchNwicRiverLevel, fetchNwicRiverDischarge } = require('../src/services/nwicService');

test('WeatherAPI fetches and normalizes weather observations', async () => {
  const res = await fetchWeatherData('TEST_LOC', 'MEDINIPUR', 22.42, 87.32);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.source, 'WEATHERAPI');
  assert.ok(res.data);
  assert.strictEqual(res.data.location_id, 'TEST_LOC');
  assert.ok(typeof res.data.rainfall === 'number');
  assert.ok(typeof res.data.temperature === 'number');
  assert.ok(typeof res.data.humidity === 'number');
  assert.ok(typeof res.data.wind_speed === 'number');
  assert.ok(res.data.condition);
  assert.strictEqual(res.data.units.rainfall, 'mm');
});

test('NWIC service fetches West Bengal telemetry', async () => {
  const rainRes = await fetchNwicRainfall('TEST_LOC', 'West Medinipur');
  assert.strictEqual(rainRes.success, true);
  assert.strictEqual(rainRes.source, 'NWIC');
  assert.ok(rainRes.observations.length > 0);
  assert.ok(typeof rainRes.latest.rainfall === 'number');

  const levelRes = await fetchNwicRiverLevel('TEST_LOC', 'MEDINIPUR');
  assert.strictEqual(levelRes.success, true);
  assert.strictEqual(levelRes.source, 'NWIC');
  assert.ok(levelRes.observations.length > 0);
  assert.ok(typeof levelRes.latest.water_level === 'number');

  const disRes = await fetchNwicRiverDischarge('TEST_LOC', 'MEDINIPUR');
  assert.strictEqual(disRes.success, true);
  assert.strictEqual(disRes.source, 'NWIC');
  assert.ok(disRes.observations.length > 0);
  assert.ok(typeof disRes.latest.discharge === 'number');
});
