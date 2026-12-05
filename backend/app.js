const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const fileRoutes = require('./routes/fileRoutes');
const activityRoutes = require('./routes/activityRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const healthRoutes = require('./routes/healthRoutes');

const app = express();

// Trust proxy headers when deployed behind Render / reverse proxies for accurate rate limiting
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no Origin header (e.g., curl, health checks, server-to-server)
      if (!origin) {
        return callback(null, true);
      }

      if (env.frontendOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS policy blocked origin: ${origin}`));
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: [
      'Content-Disposition',
      'X-Decryption-Duration-Ms',
      'X-Cipher-Algorithm',
      'X-Auth-Tag-Verified',
      'X-Original-Filename',
    ],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRateLimiter);

app.get('/', (_req, res) => {
  res.json({
    service: 'CipherCloud Backend API',
    status: 'running',
    health: '/api/health',
  });
});

app.use('/api/health', healthRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
