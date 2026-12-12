const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';

const app = require('../src/app');
const {
  buildFallbackRecommendation,
  validateAndHydrateLLMOutput,
  generateServiceRecommendation,
} = require('../src/services/aiService');
const cacheService = require('../src/services/cacheService');

const MOCK_SERVICES = [
  {
    _id: new mongoose.Types.ObjectId(),
    serviceName: 'AC Repair',
    category: 'Home Appliance Repair',
    description: 'Diagnose and fix air conditioner cooling issues and refrigerant leaks.',
    price: 89,
    duration: 90,
    providerId: new mongoose.Types.ObjectId(),
  },
  {
    _id: new mongoose.Types.ObjectId(),
    serviceName: 'Emergency Pipe & Leak Repair',
    category: 'Plumbing',
    description: 'Rapid leak isolation, pipe joint sealing, and sink valve repair.',
    price: 85,
    duration: 60,
    providerId: new mongoose.Types.ObjectId(),
  },
  {
    _id: new mongoose.Types.ObjectId(),
    serviceName: 'Home Wi-Fi & Smart Device Setup',
    category: 'IT & Tech Support',
    description: 'Fix slow Wi-Fi, configure mesh routers, and connect smart devices.',
    price: 60,
    duration: 60,
    providerId: new mongoose.Types.ObjectId(),
  },
];

test('Root endpoint returns API info', async () => {
  const res = await request(app).get('/');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.health, '/api/health');
});

test('CORS blocks unknown origin with 403', async () => {
  const res = await request(app)
    .get('/api/health')
    .set('Origin', 'https://evil-untrusted-site.example');
  assert.equal(res.status, 403);
  assert.equal(res.body.success, false);
});

test('CORS allows local Vite development origin with credentials', async () => {
  const res = await request(app)
    .get('/')
    .set('Origin', 'http://localhost:5173');
  assert.equal(res.status, 200);
  assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173');
  assert.equal(res.headers['access-control-allow-credentials'], 'true');
});

test('Health check reports disconnected DB cleanly without crashing', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 503);
  assert.equal(res.body.success, false);
  assert.equal(res.body.database.connected, false);
  assert.equal(res.body.redis.connected, false);
});

test('Unknown API routes return structured 404 JSON', async () => {
  const res = await request(app).get('/api/unknown-endpoint');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /Route not found/);
});

test('Auth validation rejects incomplete registration payload', async () => {
  const res = await request(app).post('/api/auth/register').send({ email: 'a@b.com' });
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /Missing required field/);
});

test('Auth registration blocks public admin role creation', async () => {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Test Admin',
    email: 'admin-attempt@example.com',
    password: 'Password123!',
    role: 'admin',
  });
  assert.equal(res.status, 403);
  assert.equal(res.body.success, false);
});

test('Protected endpoints reject unauthenticated requests with 401', async () => {
  const endpoints = [
    { method: 'get', path: '/api/bookings/my' },
    { method: 'get', path: '/api/providers/dashboard' },
    { method: 'get', path: '/api/admin/stats' },
    { method: 'post', path: '/api/ai/recommend' },
  ];

  for (const ep of endpoints) {
    const res = await request(app)[ep.method](ep.path);
    assert.equal(res.status, 401, `Expected 401 for ${ep.path}`);
    assert.equal(res.body.success, false);
  }
});

test('Redis cache service degrades gracefully when Redis is disconnected', async () => {
  assert.equal(await cacheService.getJSON('services:list:test'), null);
  assert.equal(await cacheService.setJSON('services:list:test', { ok: true }), false);
  assert.equal(await cacheService.acquireSlotLock('prov1', '2026-12-20', '10:00'), true);
  assert.equal(await cacheService.isTokenBlacklisted('sample-token'), false);
  assert.equal(await cacheService.invalidateServiceCaches(), 0);
});

test('AI fallback classifies "My AC is not cooling properly." into Home Appliance Repair', () => {
  const result = buildFallbackRecommendation('My AC is not cooling properly.', MOCK_SERVICES);
  assert.equal(result.category, 'Home Appliance Repair');
  assert.equal(result.source, 'fallback');
  assert.ok(result.recommendedServices.length >= 1);
  assert.equal(result.recommendedServices[0].serviceName, 'AC Repair');
  assert.ok(result.recommendedServices[0].serviceId);
});

test('AI output validator filters out hallucinated services not in MongoDB catalog', () => {
  const llmOutput = {
    category: 'Home Appliance Repair',
    problem: 'Air conditioner cooling issue',
    recommendedServices: [
      { serviceName: 'Non-Existent Helicopter Repair', reason: 'Hallucinated service' },
      { serviceName: 'AC Repair', reason: 'Suitable for diagnosing and fixing cooling problems' },
    ],
  };

  const validated = validateAndHydrateLLMOutput(llmOutput, MOCK_SERVICES);
  assert.ok(validated);
  assert.equal(validated.recommendedServices.length, 1);
  assert.equal(validated.recommendedServices[0].serviceName, 'AC Repair');
  assert.equal(validated.source, 'llm');
});

test('AI service falls back automatically when LLM_API_KEY is absent', async () => {
  const result = await generateServiceRecommendation(
    'Water is leaking under my kitchen sink',
    MOCK_SERVICES,
    ['Home Appliance Repair', 'Plumbing', 'IT & Tech Support']
  );
  assert.equal(result.category, 'Plumbing');
  assert.equal(result.recommendedServices[0].serviceName, 'Emergency Pipe & Leak Repair');
  assert.equal(result.source, 'fallback');
});

const LIVE_MONGO = process.env.MONGODB_URI;
test(
  'Live MongoDB Integration: auth, service CRUD, booking conflict prevention & cancellation',
  { skip: !LIVE_MONGO },
  async () => {
    const { connectDB } = require('../src/config/db');
    const User = require('../src/models/User');
    const Service = require('../src/models/Service');
    const Booking = require('../src/models/Booking');

    await connectDB();

    const suffix = Date.now();
    const custRes = await request(app).post('/api/auth/register').send({
      name: 'Integration Customer',
      email: `cust-${suffix}@test.local`,
      password: 'Password123!',
      role: 'customer',
    });
    assert.equal(custRes.status, 201);
    const custToken = custRes.body.token;

    const provRes = await request(app).post('/api/auth/register').send({
      name: 'Integration Provider',
      email: `prov-${suffix}@test.local`,
      password: 'Password123!',
      role: 'provider',
    });
    assert.equal(provRes.status, 201);
    const provToken = provRes.body.token;

    // Create Service as Provider
    const svcRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${provToken}`)
      .send({
        serviceName: `Test AC Service ${suffix}`,
        category: 'Home Appliance Repair',
        description: 'Integration test AC service',
        price: 99,
        duration: 60,
      });
    assert.equal(svcRes.status, 201);
    const serviceId = svcRes.body.service._id;

    // Book Appointment
    const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const book1 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        serviceId,
        appointmentDate: date,
        appointmentTime: '11:00',
        customerDescription: 'AC warm air test',
      });
    assert.equal(book1.status, 201);
    const bookingId = book1.body.booking._id;

    // Double Booking Prevention (expect 409)
    const book2 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        serviceId,
        appointmentDate: date,
        appointmentTime: '11:00',
      });
    assert.equal(book2.status, 409);

    // Cancel Booking
    const cancelRes = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${custToken}`);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.booking.status, 'Cancelled');

    // Cleanup test documents
    await Booking.deleteMany({ serviceId });
    await Service.deleteMany({ _id: serviceId });
    await User.deleteMany({
      email: { $in: [`cust-${suffix}@test.local`, `prov-${suffix}@test.local`] },
    });
    await mongoose.disconnect();
  }
);
