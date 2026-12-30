const pool = require("../config/db");

async function canLeadCreateEvents() {
  const r = await pool.query(
    "SELECT value FROM app_settings WHERE key = 'lead_can_create_events' LIMIT 1"
  );
  return r.rows.length > 0 && r.rows[0].value === "true";
}

/* ================= GET SETTINGS ================= */
exports.getSettings = async (req, res) => {
  try {
    const allowed = await canLeadCreateEvents();
    res.json({ lead_can_create_events: allowed });
  } catch (err) {
    console.error("Get calendar settings error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= UPDATE SETTINGS (Admin only) ================= */
exports.updateSettings = async (req, res) => {
  try {
    const val = req.body.lead_can_create_events ? "true" : "false";
    await pool.query(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ('lead_can_create_events', $1, CURRENT_TIMESTAMP)
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = CURRENT_TIMESTAMP`,
      [val]
    );
    res.json({
      message: val === "true"
        ? "Team Leads can now create calendar events."
        : "Calendar event creation restricted to Admin only.",
      lead_can_create_events: val === "true"
    });
  } catch (err) {
    console.error("Update calendar settings error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= GET EVENTS, HOLIDAYS & LEAVES ================= */
exports.getCalendarData = async (req, res) => {
  try {
    const month = req.query.month; // YYYY-MM optional
    let startDate = null;
    let endDate = null;

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split("-").map(Number);
      startDate = `${y}-${String(m).padStart(2, "0")}-01`;
      const lastDay = new Date(y, m, 0).getDate();
      endDate = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    }

    const evQuery = startDate
      ? pool.query(
          `SELECT e.*, u.name AS created_by_name
           FROM calendar_events e
           LEFT JOIN users u ON u.id = e.created_by
           WHERE e.event_date BETWEEN $1 AND $2
           ORDER BY e.event_date ASC, e.event_time ASC NULLS LAST`,
          [startDate, endDate]
        )
      : pool.query(
          `SELECT e.*, u.name AS created_by_name
           FROM calendar_events e
           LEFT JOIN users u ON u.id = e.created_by
           ORDER BY e.event_date DESC, e.event_time ASC NULLS LAST
           LIMIT 120`
        );

    const holQuery = startDate
      ? pool.query(
          `SELECT id, holiday_date, name FROM holidays
           WHERE holiday_date BETWEEN $1 AND $2 ORDER BY holiday_date ASC`,
          [startDate, endDate]
        )
      : pool.query(
          `SELECT id, holiday_date, name FROM holidays ORDER BY holiday_date DESC LIMIT 60`
        );

    // Leaves: Admin & Team Lead see all/team; Member sees own + approved
    const leaveQuery = startDate
      ? pool.query(
          `SELECT l.id, l.user_id, u.name AS user_name, u.role, l.from_date, l.to_date,
                  l.status, COALESCE(l.leave_type, 'REGULAR') AS leave_type,
                  COALESCE(l.leave_days, 1) AS leave_days, l.reason
           FROM leave_requests l
           JOIN users u ON u.id = l.user_id
           WHERE l.status IN ('APPROVED', 'PENDING')
             AND l.from_date <= $2 AND l.to_date >= $1
             AND ($3 IN ('ADMIN', 'TEAM_LEAD') OR l.user_id = $4)
           ORDER BY l.from_date ASC`,
          [startDate, endDate, req.user.role, req.user.id]
        )
      : pool.query(
          `SELECT l.id, l.user_id, u.name AS user_name, u.role, l.from_date, l.to_date,
                  l.status, COALESCE(l.leave_type, 'REGULAR') AS leave_type,
                  COALESCE(l.leave_days, 1) AS leave_days, l.reason
           FROM leave_requests l
           JOIN users u ON u.id = l.user_id
           WHERE l.status IN ('APPROVED', 'PENDING')
             AND ($1 IN ('ADMIN', 'TEAM_LEAD') OR l.user_id = $2)
           ORDER BY l.from_date DESC LIMIT 100`,
          [req.user.role, req.user.id]
        );

    const [evRes, holRes, leaveRes, leadAllowed] = await Promise.all([
      evQuery, holQuery, leaveQuery, canLeadCreateEvents()
    ]);

    res.json({
      events: evRes.rows,
      holidays: holRes.rows,
      leaves: leaveRes.rows,
      lead_can_create_events: leadAllowed,
      can_create: req.user.role === "ADMIN" || (req.user.role === "TEAM_LEAD" && leadAllowed)
    });
  } catch (err) {
    console.error("Get calendar data error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= CREATE EVENT ================= */
exports.createEvent = async (req, res) => {
  try {
    const role = req.user.role;
    if (role !== "ADMIN") {
      if (role !== "TEAM_LEAD") {
        return res.status(403).json({ message: "Only Admin or authorized Team Leads can create calendar events." });
      }
      const allowed = await canLeadCreateEvents();
      if (!allowed) {
        return res.status(403).json({ message: "Admin has not enabled calendar event creation for Team Leads." });
      }
    }

    const { title, description, event_type, event_date, event_time, project_id } = req.body;
    if (!title || !event_date) {
      return res.status(400).json({ message: "Title and date are required." });
    }

    const allowedTypes = ["MEETING", "MILESTONE", "REMINDER", "EVENT"];
    const type = allowedTypes.includes((event_type || "").toUpperCase())
      ? event_type.toUpperCase()
      : "EVENT";

    const result = await pool.query(
      `INSERT INTO calendar_events (title, description, event_type, event_date, event_time, project_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [title.trim(), (description || "").trim() || null, type, event_date, event_time || null, project_id || null, req.user.id]
    );

    res.status(201).json({ message: "Event added to calendar", event: result.rows[0] });
  } catch (err) {
    console.error("Create event error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* ================= DELETE EVENT ================= */
exports.deleteEvent = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid event ID" });

    if (req.user.role === "ADMIN") {
      await pool.query("DELETE FROM calendar_events WHERE id = $1", [id]);
    } else if (req.user.role === "TEAM_LEAD") {
      const allowed = await canLeadCreateEvents();
      if (!allowed) return res.status(403).json({ message: "Not authorized to delete events." });
      const r = await pool.query("DELETE FROM calendar_events WHERE id = $1 AND created_by = $2", [id, req.user.id]);
      if (r.rowCount === 0) return res.status(403).json({ message: "You can only delete events you created." });
    } else {
      return res.status(403).json({ message: "Not authorized." });
    }

    res.json({ message: "Event deleted" });
  } catch (err) {
    console.error("Delete event error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
