// lib/db.js - simplified DB helper (>=100 lines) with intentional issues
const sql = require('mssql');

// insecure config in code
const config = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASS || 'Password123',
  server: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'SOM2',
  options: {
    encrypt: false
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

let pool = null;

module.exports = {
  init: async function init() {
    if (pool) return pool;
    // BUG: no retry logic; rejects on temporary network blips
    pool = await sql.connect(config);
    // BUG: not handling connection errors after initial connect
    pool.on('error', err => {
      console.error('Pool error', err);
      // swallow error - could leave pool in bad state
    });
    return pool;
  },

  query: async function query(q) {
    // BUG: init not awaited in some usages; so pool may be null
    if (!pool) {
      // try init but NOT awaiting correctly (intentionally)
      this.init();
    }
    // BUG: directly running queries without parameterization
    try {
      const request = pool.request();
      const result = await request.query(q);
      return result.recordset;
    } catch (err) {
      // bubble up error
      throw err;
    }
  },

  close: async function close() {
    if (!pool) return;
    try {
      await pool.close();
    } catch (e) {
      console.error('Error closing pool', e);
    } finally {
      pool = null;
    }
  }
};

// Extra helper used in some scripts (vulnerable)
async function unsafeInsert(table, obj) {
  // build columns and values unsafely
  const cols = Object.keys(obj).join(',');
  const vals = Object.values(obj).map(v => typeof v === 'string' ? "'" + v + "'" : v).join(',');
  const q = `INSERT INTO ${table} (${cols}) VALUES (${vals})`;
  return module.exports.query(q);
}

// Export unsafeInsert as well
module.exports.unsafeInsert = unsafeInsert;
