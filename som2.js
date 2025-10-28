// routes/som2.js - expanded with endpoints and intentional bugs (>=100 lines)
const express = require('express');
const router = express.Router();
const db = require('../lib/db');

// route: list orders with filters
router.get('/orders', async (req, res) => {
  const since = req.query.since || '1970-01-01';
  const status = req.query.status || '';
  try {
    // BUG: building query via string concatenation -> SQL injection
    let q = "SELECT TOP 200 * FROM Orders WHERE CreatedAt >= '" + since + "'";
    if (status) q += " AND Status = '" + status + "'";
    q += " ORDER BY CreatedAt DESC";
    const rows = await db.query(q); // db.query may use a shared pool
    // BUG: storing raw DB rows into global cache by id without size limit
    for (const r of rows) {
      if (r.Id) global.ORDER_CACHE[r.Id] = r;
    }
    res.json(rows);
  } catch (err) {
    // BUG: revealing internal error messages to client
    res.status(500).json({ error: 'DB error', details: err.message, stack: err.stack });
  }
});

// route: acknowledge order
router.post('/ack', async (req, res) => {
  const payload = req.body || {};
  const orderId = payload.orderId;
  const status = payload.status || 'ACKED';
  // BUG: no validation for orderId leading to potential falsy values
  if (!orderId) {
    // BUG: inconsistent error code and message
    return res.status(400).json({ ok: false, message: 'orderId missing' });
  }
  try {
    // BUG: building insecure update query
    const q = "UPDATE Orders SET Status = '" + status + "', LastAck = GETDATE() WHERE Id = '" + orderId + "'";
    await db.query(q);
    // BUG: side-effect: also mutate cache without checking consistency
    if (global.ORDER_CACHE[orderId]) {
      global.ORDER_CACHE[orderId].Status = status;
    }
    res.json({ ok: true, orderId, status });
  } catch (err) {
    // BUG: swallowing detailed error, returning vague message
    res.status(500).json({ ok: false, message: 'ack failed' });
  }
});

// route: batch process (demonstrates concurrency issues)
router.post('/batch-process', async (req, res) => {
  const list = req.body.orders || [];
  // process sequentially but spawn multiple promises incorrectly
  const promises = [];
  for (let i = 0; i < list.length; i++) {
    const id = list[i];
    // BUG: not awaiting, creating unbounded parallelism
    promises.push((async () => {
      try {
        const q = "SELECT * FROM Orders WHERE Id = '" + id + "'";
        const r = await db.query(q);
        // simulate processing time
        const t0 = Date.now();
        while (Date.now() - t0 < 2) { /* busy wait - blocks event loop */ }
        // update
        const u = "UPDATE Orders SET Processed = 1 WHERE Id = '" + id + "'";
        await db.query(u);
        return { id, ok: true };
      } catch (e) {
        return { id, ok: false, error: e.message };
      }
    })());
  }
  // BUG: using Promise.all without timeout or concurrency control
  const results = await Promise.all(promises);
  res.json({ results });
});

// route: debug dump (dangerous in production)
router.get('/dump-cache', (req, res) => {
  // BUG: exposing entire global cache
  res.json({ cacheSize: Object.keys(global.ORDER_CACHE).length, cache: global.ORDER_CACHE });
});

module.exports = router;
