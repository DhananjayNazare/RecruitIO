const { Pool } = require("pg");

console.log("Connecting to database…");

function asBool(value, fallback = false) {
  if (value == null) return fallback;
  return ["1", "true", "yes", "on"].includes(String(value).toLowerCase());
}

const useDbSsl = asBool(process.env.DB_SSL, false);
const rejectUnauthorized = asBool(
  process.env.DB_SSL_REJECT_UNAUTHORIZED,
  false,
);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Keep SSL opt-in so Docker/local Postgres works without TLS.
  ssl: useDbSsl ? { rejectUnauthorized } : false,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on("error", (err) => {
  console.error("Unexpected DB pool error", err);
});

module.exports = pool;
