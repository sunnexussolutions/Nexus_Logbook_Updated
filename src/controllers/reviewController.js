const pool = require("../config/db");
const { todayIST } = require("../utils/istTime");

/* ================= LIST DAILY REPORTS FOR REVIEW ================= */
exports.getDailyReviewQueue = async (req, res) => {
  try {
    const date = req.query.date && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : todayIST();

    if (req.user.role === "ADMIN") {
      const r = await pool.query(
        `SELECT wr.id, wr.user_id, u.user_id AS emp_code, u.name AS user_name, u.role,
                wr.report_date, wr.work_done, wr.shift1_work, wr.shift2_work, wr.next_day_tasks,
                COALESCE(wr.is_reviewed, FALSE) AS is_reviewed, wr.reviewed_at, wr.review_note,
                rv.name AS reviewed_by_name
         FROM work_reports wr
         JOIN users u ON u.id = wr.user_id
         LEFT JOIN users rv ON rv.id = wr.reviewed_by
         WHERE wr.report_type = 'DAILY' AND wr.report_date = $1
         ORDER BY wr.is_reviewed ASC, u.name ASC`,
        [date]
      );
      return res.json({ date, scope: "ALL", reports: r.rows });
    }

    if (req.user.role === "TEAM_LEAD") {
      // Team Leads review only members assigned to their projects
      const r = await pool.query(
        `SELECT wr.id, wr.user_id, u.user_id AS emp_code, u.name AS user_name, u.role,
                wr.report_date, wr.work_done, wr.shift1_work, wr.shift2_work, wr.next_day_tasks,
                COALESCE(wr.is_reviewed, FALSE) AS is_reviewed, wr.reviewed_at, wr.review_note,
                rv.name AS reviewed_by_name
         FROM work_reports wr
         JOIN users u ON u.id = wr.user_id
         LEFT JOIN users rv ON rv.id = wr.reviewed_by
         WHERE wr.report_type = 'DAILY'
           AND wr.report_date = $1
           AND EXISTS (
             SELECT 1 FROM project_members pm
             JOIN projects p ON p.id = pm.project_id
             WHERE pm.member_id = wr.user_id AND p.assigned_to = $2
           )
         ORDER BY COALESCE(wr.is_reviewed, FALSE) ASC, u.name ASC`,
        [date, req.user.id]
      );
      return res.json({ date, scope: "PROJECT_MEMBERS", reports: r.rows });
    }

    return res.status(403).json({ message: "Admin or Team Lead access required." });
  } catch (err) {
    console.error("Review queue error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= REVIEW ONE REPORT ================= */
exports.reviewOne = async (req, res) => {
  try {
    const reportId = Number(req.params.reportId);
    const note = (req.body.review_note || "").trim() || null;

    if (!["ADMIN", "TEAM_LEAD"].includes(req.user.role)) {
      return res.status(403).json({ message: "Admin or Team Lead access required." });
    }

    if (req.user.role === "TEAM_LEAD") {
      const check = await pool.query(
        `SELECT 1
         FROM work_reports wr
         JOIN project_members pm ON pm.member_id = wr.user_id
         JOIN projects p ON p.id = pm.project_id
         WHERE wr.id = $1 AND p.assigned_to = $2
         LIMIT 1`,
        [reportId, req.user.id]
      );
      if (check.rows.length === 0) {
        return res.status(403).json({ message: "You can only review reports of members in your assigned projects." });
      }
    }

    await pool.query(
      `UPDATE work_reports
       SET is_reviewed = TRUE, reviewed_by = $1, reviewed_at = CURRENT_TIMESTAMP, review_note = $2
       WHERE id = $3`,
      [req.user.id, note, reportId]
    );

    res.json({ message: "Report marked as reviewed." });
  } catch (err) {
    console.error("Review one error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= REVIEW ALL REPORTS FOR DATE ================= */
exports.reviewAll = async (req, res) => {
  try {
    const date = req.body.date && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
      ? req.body.date
      : todayIST();

    if (req.user.role === "ADMIN") {
      const r = await pool.query(
        `UPDATE work_reports
         SET is_reviewed = TRUE, reviewed_by = $1, reviewed_at = CURRENT_TIMESTAMP
         WHERE report_type = 'DAILY' AND report_date = $2 AND COALESCE(is_reviewed, FALSE) = FALSE`,
        [req.user.id, date]
      );
      return res.json({ message: `Reviewed ${r.rowCount} report(s).`, count: r.rowCount });
    }

    if (req.user.role === "TEAM_LEAD") {
      const r = await pool.query(
        `UPDATE work_reports wr
         SET is_reviewed = TRUE, reviewed_by = $1, reviewed_at = CURRENT_TIMESTAMP
         WHERE wr.report_type = 'DAILY'
           AND wr.report_date = $2
           AND COALESCE(wr.is_reviewed, FALSE) = FALSE
           AND EXISTS (
             SELECT 1 FROM project_members pm
             JOIN projects p ON p.id = pm.project_id
             WHERE pm.member_id = wr.user_id AND p.assigned_to = $1
           )`,
        [req.user.id, date]
      );
      return res.json({ message: `Reviewed ${r.rowCount} project member report(s).`, count: r.rowCount });
    }

    return res.status(403).json({ message: "Admin or Team Lead access required." });
  } catch (err) {
    console.error("Review all error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
