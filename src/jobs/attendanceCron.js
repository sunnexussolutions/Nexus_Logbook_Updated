const cron = require("node-cron");
const pool = require("../config/db");
const { todayIST } = require("../utils/istTime");

/**
 * IMPORTANT: The auto-checkout with penalty logic lives in
 * src/scheduler/emailScheduler.js (7:00 PM IST).
 *
 * This cron only seeds missing attendance rows (ABSENT/HOLIDAY)
 * for users who never checked in at all. It runs at 11:30 PM IST
 * (well after the penalty job) so it never interferes.
 */
const runAttendanceAutomation = () => {

  // Runs every day at 11:30 PM IST — just ensures all users have a row
  cron.schedule("30 23 * * *", async () => {
    console.log("⏳ Running attendance row seeder (ABSENT/HOLIDAY fallback)...");

    try {
      const today = todayIST();
      const holidayRes = await pool.query(
        `SELECT 1
         FROM holidays
         WHERE holiday_date = $1
            OR EXTRACT(DOW FROM $1::date) = 0
         LIMIT 1`,
        [today]
      );
      const fallbackStatus = holidayRes.rows.length > 0 ? "HOLIDAY" : "ABSENT";

      // Ensure all users have an attendance record for today
      const result = await pool.query(`
        INSERT INTO attendance (user_id, date, status)
        SELECT u.id, $1, $2
        FROM users u
        WHERE NOT EXISTS (
            SELECT 1
            FROM user_pauses up
            WHERE up.user_id = u.id
              AND $1::date BETWEEN up.start_date AND up.end_date
          )
          AND NOT EXISTS (
            SELECT 1 FROM attendance a
            WHERE a.user_id = u.id
              AND a.date = $1
          )
      `, [today, fallbackStatus]);

      console.log(`✅ Attendance row seeder done (${result.rowCount} rows inserted as ${fallbackStatus})`);

      // F5: If it was a working day (ABSENT), block next-day check-in & deduct 1 leave for unexcused absences
      if (fallbackStatus === "ABSENT" && result.rowCount > 0) {
        const unexcused = await pool.query(`
          SELECT a.user_id
          FROM attendance a
          JOIN users u ON u.id = a.user_id
          WHERE a.date = $1
            AND a.status = 'ABSENT'
            AND u.role <> 'ADMIN'
            AND NOT EXISTS (
              SELECT 1 FROM leave_requests lr
              WHERE lr.user_id = a.user_id
                AND lr.status IN ('APPROVED', 'PENDING')
                AND $1::date BETWEEN lr.from_date AND lr.to_date
            )
            AND NOT EXISTS (
              SELECT 1 FROM user_pauses up
              WHERE up.user_id = a.user_id
                AND $1::date BETWEEN up.start_date AND up.end_date
            )
        `, [today]);

        for (const row of unexcused.rows) {
          await pool.query(
            `UPDATE users
             SET checkin_blocked = TRUE,
                 block_reason = $2
             WHERE id = $1`,
            [row.user_id, `Check-in blocked: unexcused absence on ${today} without applying leave. Contact Admin to unlock.`]
          );

          // Deduct 1 leave from leave_balances if row exists
          await pool.query(
            `UPDATE leave_balances
             SET used = COALESCE(used, 0) + 1,
                 remaining = GREATEST(0, COALESCE(remaining, 0) - 1)
             WHERE user_id = $1`,
            [row.user_id]
          );

          await pool.query(
            `INSERT INTO notifications (user_id, message, is_read, created_at)
             VALUES ($1, $2, FALSE, NOW())`,
            [row.user_id, `Check-in blocked due to unexcused absence on ${today}. 1 leave deducted. Please contact Admin to unlock.`]
          );
        }
        console.log(`🔒 F5 processed ${unexcused.rowCount} unexcused absence(s)`);
      }

    } catch (err) {
      console.error("❌ Attendance row seeder error:", err);
    }
  }, { timezone: "Asia/Kolkata" });

};

module.exports = runAttendanceAutomation;
