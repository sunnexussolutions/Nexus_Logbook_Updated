const pool = require("../config/db");
const { todayIST, getWeekRangeIST } = require("../utils/istTime");

/* ================= HELPER: WEEK RANGE ================= */
const getWeekRange = () => getWeekRangeIST();

/* ================= DAILY REPORT (F2: Next-day tasks + F11: Two shifts) ================= */
exports.submitDailyReport = async (req, res) => {
  try {
    const userId = req.user.id;
    const { title, work_done, shift1_work, shift2_work, next_day_tasks } = req.body;

    const s1 = (shift1_work || "").trim();
    const s2 = (shift2_work || "").trim();
    const nextTasks = (next_day_tasks || "").trim();

    let combined = (work_done || "").trim();
    if (s1 || s2) {
      const parts = [];
      if (s1) parts.push(`Shift 1: ${s1}`);
      if (s2) parts.push(`Shift 2: ${s2}`);
      combined = parts.join("\n");
    }

    if (!combined) {
      return res.status(400).json({ message: "Please enter Shift 1 work details before submitting" });
    }

    const today = todayIST();

    // Check if user has an approved HALF_DAY leave today (makes Shift 2 optional)
    const halfDayCheck = await pool.query(
      `SELECT 1 FROM leave_requests
       WHERE user_id = $1 AND status = 'APPROVED'
         AND leave_type = 'HALF_DAY'
         AND $2::date BETWEEN from_date AND to_date
       LIMIT 1`,
      [userId, today]
    );
    const isHalfDay = halfDayCheck.rows.length > 0;

    if (s1 && !s2 && !isHalfDay && req.body.require_two_shifts !== false) {
      return res.status(400).json({
        message: "Both Shift 1 and Shift 2 work logs are required (Shift 2 is optional only on approved Half-day leave)."
      });
    }

    await pool.query(
      `INSERT INTO work_reports (user_id, report_type, report_date, title, work_done, shift1_work, shift2_work, next_day_tasks)
       VALUES ($1, 'DAILY', $2, $3, $4, $5, $6, $7)`,
      [userId, today, title || null, combined, s1 || null, s2 || null, nextTasks || null]
    );

    res.json({ message: "Daily work report submitted" });

  } catch (err) {
    if (err.code === "23505") {
      return res.status(400).json({ message: "Daily report already submitted" });
    }
    console.error("Daily report error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= WEEKLY REPORT ================= */
exports.submitWeeklyReport = async (req, res) => {
  try {
    const userId = req.user.id;
    const { title, work_done, skills_learned, project_update } = req.body;

    if (!work_done || !skills_learned || !project_update) {
      return res.status(400).json({ message: "All weekly report fields are required (work done, skills learned, and project update)" });
    }

    const { weekStart, weekEnd } = getWeekRange();

    await pool.query(
      `INSERT INTO work_reports (user_id, report_type, week_start, week_end, title, work_done, skills_learned, project_update)
       VALUES ($1, 'WEEKLY', $2, $3, $4, $5, $6, $7)`,
      [userId, weekStart, weekEnd, title || null, work_done, skills_learned, project_update]
    );

    res.json({ message: "Weekly report submitted successfully" });

  } catch (err) {
    if (err.code === "23505") {
      return res.status(400).json({ message: "Weekly report already submitted for this week" });
    }
    console.error("Weekly report error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.getMyReports = async (req, res) => {
  try {
    const userId = req.user.id;
    const { type } = req.query;

    if (!["DAILY", "WEEKLY"].includes(type)) {
      return res.status(400).json({ message: "Invalid report type" });
    }

    const result = await pool.query(
      `SELECT id, report_type, report_date, week_start, week_end, title, work_done,
              shift1_work, shift2_work, next_day_tasks,
              is_reviewed, reviewed_at, review_note,
              skills_learned, project_update, created_at
       FROM work_reports
       WHERE user_id = $1 AND report_type = $2
       ORDER BY created_at DESC`,
      [userId, type]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Get my reports error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= CHECK TODAY'S REPORT ================= */
exports.checkTodayReport = async (req, res) => {
  try {
    const userId = req.user.id;
    const today = todayIST();

    const result = await pool.query(
      `SELECT 1 FROM work_reports
       WHERE user_id = $1 AND report_type = 'DAILY' AND report_date = $2
       LIMIT 1`,
      [userId, today]
    );

    res.json({ submitted: result.rows.length > 0 });

  } catch (err) {
    console.error("Check today report error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= CHECK THIS WEEK'S REPORT ================= */
exports.checkWeeklyReport = async (req, res) => {
  try {
    const userId = req.user.id;
    const { weekStart } = getWeekRange();

    const result = await pool.query(
      `SELECT 1 FROM work_reports
       WHERE user_id = $1 AND report_type = 'WEEKLY' AND week_start = $2
       LIMIT 1`,
      [userId, weekStart]
    );

    res.json({ submitted: result.rows.length > 0 });

  } catch (err) {
    console.error("Check weekly report error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= PENDING MISSED CHECKOUTS ================= */
exports.getPendingMissed = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, date, auto_checkout_at FROM missed_checkouts
       WHERE user_id = $1 AND status = 'PENDING' ORDER BY date DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Get pending missed error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= SUBMIT MISSED REPORT ================= */
exports.submitMissedReport = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id, work_done, late_reason } = req.body;

    if (!work_done || !late_reason) {
      return res.status(400).json({ message: "Work done and reason are required" });
    }

    const check = await pool.query(
      `SELECT id, date FROM missed_checkouts WHERE id = $1 AND user_id = $2 AND status = 'PENDING'`,
      [id, userId]
    );

    if (check.rows.length === 0) {
      return res.status(404).json({ message: "Record not found" });
    }

    const missedDate = check.rows[0].date;

    await pool.query(
      `UPDATE missed_checkouts SET work_done = $1, late_reason = $2, submitted_at = NOW(), status = 'SUBMITTED' WHERE id = $3`,
      [work_done, late_reason, id]
    );

    // Also insert actual daily work report for that date
    try {
      await pool.query(
        `INSERT INTO work_reports (user_id, report_type, report_date, work_done) VALUES ($1, 'DAILY', $2, $3)`,
        [userId, missedDate, work_done]
      );
    } catch (dupErr) {
      if (dupErr.code !== '23505') throw dupErr;
    }

    // F9: Track cumulative missed checkouts — every 5th (5, 10, 15...) deducts 1 leave
    const cntRes = await pool.query(
      `UPDATE users
       SET missed_checkout_count = COALESCE(missed_checkout_count, 0) + 1
       WHERE id = $1
       RETURNING missed_checkout_count`,
      [userId]
    );
    const totalMissed = Number(cntRes.rows[0]?.missed_checkout_count || 0);
    let penaltyNote = "";
    if (totalMissed > 0 && totalMissed % 5 === 0) {
      await pool.query(
        `UPDATE leave_balances
         SET used = COALESCE(used, 0) + 1,
             remaining = GREATEST(0, COALESCE(remaining, 0) - 1)
         WHERE user_id = $1`,
        [userId]
      );
      penaltyNote = ` Note: You reached ${totalMissed} missed checkouts — 1 leave has been deducted.`;
      await pool.query(
        `INSERT INTO notifications (user_id, message, is_read, created_at)
         VALUES ($1, $2, FALSE, NOW())`,
        [userId, `Penalty: 1 leave deducted for reaching ${totalMissed} missed checkouts.`]
      );
    }

    res.json({
      message: `Late report submitted successfully.${penaltyNote}`,
      missed_checkout_count: totalMissed,
      leave_deducted: totalMissed > 0 && totalMissed % 5 === 0
    });
  } catch (err) {
    console.error("Submit missed report error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
