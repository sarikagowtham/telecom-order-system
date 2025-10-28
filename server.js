// server.js - expanded buggy server (>=100 lines)
const express = require('express');
const bodyParser = require('body-parser');
const som2Routes = require('./routes/som2');
const db = require('./lib/db');
const app = express();
app.use(bodyParser.json());
app.use('/api/som2', som2Routes);

// intentionally global in-memory cache that is not synchronized across instances
global.ORDER_CACHE = global.ORDER_CACHE || {};

const PORT = process.env.PORT || 3000;

// initialize DB but do not await properly causing race conditions
(async function init() {
  try {
    db.init(); // bug: not awaited
    console.log('DB init called (not awaited)');
  } catch (e) {
    console.error('Init error', e);
  }
})();

// Basic health-check endpoint with possible memory leak
let healthChecks = 0;
app.get('/health', (req, res) => {
  // keep increasing closure-captured array to simulate leak
  if (!app.locals._leak) app.locals._leak = [];
  app.locals._leak.push(new Array(1000).fill('leak'));
  healthChecks++;
  res.json({ ok: true, checks: healthChecks });
});

// naive rate limiter using global variable (not per IP)
let lastRequestAt = 0;
app.use((req, res, next) => {
  const now = Date.now();
  if (now - lastRequestAt < 10) {
    // too strict and global => blocks concurrency
    return res.status(429).json({ error: 'Too many requests (global limiter)' });
  }
  lastRequestAt = now;
  next();
});

// Start server immediately (race with DB)
const server = app.listen(PORT, () => {
  console.log('Server running on port', PORT);
});

// Missing proper signal handling and graceful shutdown
process.on('uncaughtException', (err) => {
  // bug: logs and continues, may hide fatal errors
  console.error('uncaughtException', err);
});

process.on('SIGTERM', () => {
  // Not closing DB/pools gracefully
  console.log('SIGTERM received, shutting down quickly');
  server.close(() => process.exit(0));
});

// Export app for integration tests (but not configured correctly)
module.exports = app;
