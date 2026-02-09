const Database = require('better-sqlite3');
const path = require('path');

// Initialize database
const db = new Database(path.join(__dirname, '..', 'bets.db'), { verbose: console.log });

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Initialize schema
function initializeSchema() {
  // Create questions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      type TEXT,
      status TEXT DEFAULT 'open',
      correct_option_id INTEGER DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create options table
  db.exec(`
    CREATE TABLE IF NOT EXISTS options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      FOREIGN KEY (question_id) REFERENCES questions(id)
    )
  `);

  // Create submissions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL,
      option_id INTEGER NOT NULL,
      player TEXT NOT NULL,
      amount INTEGER DEFAULT 100,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(question_id, player),
      FOREIGN KEY (question_id) REFERENCES questions(id),
      FOREIGN KEY (option_id) REFERENCES options(id)
    )
  `);

  // Create payouts table
  db.exec(`
    CREATE TABLE IF NOT EXISTS payouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL,
      player TEXT NOT NULL,
      amount INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (question_id) REFERENCES questions(id)
    )
  `);

  // Create sessions table (at most one row; tracks whether the session has been finalized)
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      ended_at DATETIME DEFAULT NULL
    )
  `);

  // Ensure the single session row exists
  db.exec(`INSERT OR IGNORE INTO sessions (id) VALUES (1)`);

  console.log('✅ Database schema initialized');
}

// Run initialization
initializeSchema();

module.exports = db;
