require("dotenv").config();
const express = require("express");
const cors = require("cors");
const pool = require("./db");

const app = express();

// ── Middleware ────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Request logger (dev)
if (process.env.NODE_ENV !== "production") {
  app.use((req, _res, next) => {
    console.log(
      `${new Date().toISOString().slice(11, 19)} ${req.method} ${req.path}`,
    );
    next();
  });
}

// ── Routes ────────────────────────────────────────────────────
app.use("/api/auth", require("./routes/auth"));
app.use("/api/jobs", require("./routes/jobs"));
app.use("/api/candidates", require("./routes/candidates"));
app.use("/api/interviews", require("./routes/interviews"));
app.use("/api", require("./routes/misc"));

// Health check
app.get("/health", (_req, res) =>
  res.json({ ok: true, ts: new Date().toISOString() }),
);

// 404
app.use((_req, res) => res.status(404).json({ error: "Not found" }));

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

// ── Start ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;

async function start() {
  // Wait for DB to be reachable
  let retries = 10;
  while (retries--) {
    try {
      await pool.query("SELECT 1");
      console.log("✓ Database connected");
      break;
    } catch (err) {
      if (retries === 0) {
        console.error("✗ DB connection failed:", err.message);
        process.exit(1);
      }
      console.log(`  Waiting for DB… (${retries} retries left)`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  app.listen(PORT, () =>
    console.log(`✓ API running on http://localhost:${PORT}`),
  );
}

start();
