const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const ApiError = require('./utils/ApiError');
const { getDBStatus } = require('./config/db');
const { getRedisStatus } = require('./config/redis');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const providerRoutes = require('./routes/providerRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');

const app = express();

app.set('trust proxy', 1);

function normalizeOrigin(origin) {
  return String(origin || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/\/+$/, '');
}

const LOCAL_DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

const allowedOrigins = Array.from(
  new Set([
    ...env.frontendUrl.split(',').map(normalizeOrigin).filter(Boolean),
    ...LOCAL_DEV_ORIGINS,
  ])
);

// Derive Vercel project prefix rules so preview URLs (e.g. project-hash-team.vercel.app)
// are allowed automatically whenever a *.vercel.app URL is configured in FRONTEND_URL.
const vercelProjectPrefixes = allowedOrigins
  .map((o) => {
    const match = o.match(/^https:\/\/([a-z0-9-]+?)(?:-[a-z0-9-]+)?\.vercel\.app$/i);
    if (!match) return null;
    const hostPart = o.replace(/^https:\/\//i, '').replace(/\.vercel\.app$/i, '');
    return hostPart.split('-')[0].toLowerCase();
  })
  .filter(Boolean);

function isOriginAllowed(origin) {
  if (!origin) return true; // Allow non-browser clients (Render health checks, curl, etc.)
  const normalized = normalizeOrigin(origin);

  if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
    return true;
  }

  const matchesWildcard = allowedOrigins.some((pattern) => {
    if (!pattern.includes('*')) return false;
    const escaped = pattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`, 'i').test(normalized);
  });
  if (matchesWildcard) return true;

  if (vercelProjectPrefixes.length > 0) {
    const vercelMatch = normalized.match(/^https:\/\/([a-z0-9-]+)\.vercel\.app$/i);
    if (vercelMatch) {
      const incomingSubdomain = vercelMatch[1].toLowerCase();
      return vercelProjectPrefixes.some(
        (prefix) => incomingSubdomain === prefix || incomingSubdomain.startsWith(`${prefix}-`)
      );
    }
  }

  return false;
}

const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new ApiError(403, `CORS policy blocked origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
};

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again later.',
  },
});

app.use('/api', apiLimiter);

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'Smart Service Booking API',
    health: '/api/health',
  });
});

app.get('/api/health', (req, res) => {
  const db = getDBStatus();
  const redis = getRedisStatus();

  const statusCode = db.connected ? 200 : 503;
  res.status(statusCode).json({
    success: db.connected,
    service: 'Smart Service Booking API',
    timestamp: new Date().toISOString(),
    environment: env.nodeEnv,
    database: db,
    redis,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/providers', providerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
