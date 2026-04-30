const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

function initializeDatabase(dbPath) {
  const resolvedPath = dbPath || process.env.DB_PATH || "./data/expenses.db";
  const isMemory = resolvedPath === ":memory:";
  const absolutePath = isMemory ? ":memory:" : path.resolve(resolvedPath);

  if (!isMemory) {
    const dir = path.dirname(absolutePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(absolutePath);

  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.pragma("synchronous = NORMAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id            TEXT PRIMARY KEY,
      amount_paise  INTEGER NOT NULL CHECK(amount_paise >= 0),
      category      TEXT NOT NULL CHECK(length(category) > 0),
      description   TEXT NOT NULL DEFAULT '',
      date          TEXT NOT NULL,
      created_at    TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);

    CREATE TABLE IF NOT EXISTS idempotency_keys (
      key           TEXT PRIMARY KEY,
      request_hash  TEXT NOT NULL,
      response      TEXT NOT NULL,
      status_code   INTEGER NOT NULL,
      created_at    TEXT NOT NULL
    );
  `);

  return db;
}

module.exports = { initializeDatabase };
