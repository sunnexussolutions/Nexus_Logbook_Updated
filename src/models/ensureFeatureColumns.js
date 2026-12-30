const pool = require("../config/db");

/**
 * Idempotent additive schema migration for Features 2–11.
 * Safe to run on every server startup — never drops or mutates existing data.
 */
async function ensureFeatureColumns() {
  try {
    // F2, F8, F11: work_reports columns
    await pool.query(`ALTER TABLE work_reports ADD COLUMN IF NOT EXISTS shift1_work TEXT`);
    await pool.query(`ALTER TABLE work_reports ADD COLUMN IF NOT EXISTS shift2_work TEXT`);
    await pool.query(`ALTER TABLE work_reports ADD COLUMN IF NOT EXISTS next_day_tasks TEXT`);
    await pool.query(`ALTER TABLE work_reports ADD COLUMN IF NOT EXISTS is_reviewed BOOLEAN DEFAULT FALSE`);
    await pool.query(`ALTER TABLE work_reports ADD COLUMN IF NOT EXISTS reviewed_by INTEGER`);
    await pool.query(`ALTER TABLE work_reports ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP`);
    await pool.query(`ALTER TABLE work_reports ADD COLUMN IF NOT EXISTS review_note TEXT`);

    // F5, F9: users block & missed-checkout counter columns
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS checkin_blocked BOOLEAN DEFAULT FALSE`);
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS block_reason TEXT`);
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS missed_checkout_count INTEGER DEFAULT 0`);

    // F7: leave_requests leave type & duration columns
    await pool.query(`ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS leave_type VARCHAR(30) DEFAULT 'REGULAR'`);
    await pool.query(`ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS leave_days NUMERIC(4,2) DEFAULT 1`);
    await pool.query(`ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS permission_from TIME`);
    await pool.query(`ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS permission_to TIME`);

    // F3 & F4: calendar_events table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS calendar_events (
        id SERIAL PRIMARY KEY,
        title VARCHAR(160) NOT NULL,
        description TEXT,
        event_type VARCHAR(30) NOT NULL DEFAULT 'EVENT',
        event_date DATE NOT NULL,
        event_time TIME,
        project_id INTEGER,
        created_by INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // F3: app_settings key/value table (e.g. lead_can_create_events)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key VARCHAR(80) PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Seed default permission setting if absent
    await pool.query(`
      INSERT INTO app_settings (key, value)
      VALUES ('lead_can_create_events', 'false')
      ON CONFLICT (key) DO NOTHING
    `);

    console.log("✅ Feature columns & tables ensured (F2–F11)");
  } catch (err) {
    console.error("❌ ensureFeatureColumns error:", err.message);
  }
}

module.exports = ensureFeatureColumns;
