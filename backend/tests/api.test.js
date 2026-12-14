const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const { Location, RiverObservation, WeatherObservation, Prediction } = require('../src/models');
const app = require('../src/server');

let server;
let baseUrl;

test.before(async () => {
  await connectDB();
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    server.close();
  }
  await mongoose.connection.close();
});

test('GET /api/health returns HEALTHY status', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.status, 'HEALTHY');
  assert.ok(data.database);
});

test('GET /api/locations returns populated monitoring stations', async () => {
  const res = await fetch(`${baseUrl}/api/locations`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.success, true);
  assert.ok(Array.isArray(data.data));
  assert.ok(data.data.length >= 1);
  const patna = data.data.find(l => l.location_id === 'CWC_PATNA_001');
  assert.ok(patna, 'Gandhighat Patna station should be present');
});

test('GET /api/risk-map returns geospatial station markers', async () => {
  const res = await fetch(`${baseUrl}/api/risk-map`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.success, true);
  assert.ok(Array.isArray(data.data));
  const marker = data.data[0];
  assert.ok(marker.latitude && marker.longitude);
  assert.ok(['LOW', 'MODERATE', 'HIGH', 'CRITICAL'].includes(marker.risk_level));
});

test('GET /api/weather/search returns matching cities', async () => {
  const res = await fetch(`${baseUrl}/api/weather/search?q=Kolkata`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.success, true);
  assert.ok(Array.isArray(data.results));
  assert.ok(data.results.length >= 1);
  assert.ok(data.results.some((c) => c.name.toLowerCase().includes('kolkata')));
});

test('GET /api/weather/forecast returns live WeatherAPI forecast', async () => {
  const res = await fetch(`${baseUrl}/api/weather/forecast?q=22.42,87.32&days=3`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.success, true);
  assert.strictEqual(data.source, 'WEATHERAPI');
  assert.ok(data.data.location);
  assert.ok(data.data.current);
  assert.ok(Array.isArray(data.data.forecast));
  assert.strictEqual(data.data.forecast.length, 3);
});

test('GET /api/model/status returns 404 after removal', async () => {
  const res = await fetch(`${baseUrl}/api/model/status`);
  assert.strictEqual(res.status, 404);
});

