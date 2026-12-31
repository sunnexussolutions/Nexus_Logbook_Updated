/* ============================================================
   SUN Nexus — Unified Feature Suite (Features 2–12)
   - F2 & F11: Two-shift Work Protocol + Tasks for Next Day
   - F3 & F4:  Meetings, Milestones, Reminders, Events & Leave Calendar
   - F5 & F9:  Admin Unblock Check-In + Missed Checkout Counter
   - F6 & F7:  4 Leave Types + Cancel Pending Leave + Type Badges
   - F8:       Task Review & Review All (Admin=All, Lead=Project Members)
   ============================================================ */
(() => {
  if (window.NXFeatures) return;

  const API_BASE = ["", "localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://127.0.0.1:5000"
    : "https://nexus-logbook-updated.vercel.app";

  const role = (localStorage.getItem("role") || "").toUpperCase();
  const isAdmin = role === "ADMIN";
  const isLead = role === "TEAM_LEAD";
  const isMember = !isAdmin && !isLead;

  const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token") || ""}`
  });

  const escapeHtml = (s) => String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  function ensureStyles() {
    if (document.getElementById("nx-features-styles")) return;
    const style = document.createElement("style");
    style.id = "nx-features-styles";
    style.textContent = `
      /* Shared Calendar Grid */
      .nx-cal-grid {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 6px;
      }
      .nx-cal-dow {
        text-align: center;
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748b;
        padding: 6px 0;
      }
      .nx-cal-cell {
        min-height: 78px;
        background: #f8fafc;
        border: 1px solid #e6e8f0;
        border-radius: 11px;
        padding: 6px;
        display: flex;
        flex-direction: column;
        gap: 3px;
        overflow: hidden;
        transition: border-color 0.14s ease, background-color 0.14s ease;
      }
      .nx-cal-cell:hover {
        background: #ffffff;
        border-color: rgba(79, 70, 229, 0.35);
      }
      .nx-cal-cell.is-empty {
        background: transparent;
        border-color: transparent;
      }
      .nx-cal-cell.is-today {
        background: #eef2ff;
        border-color: #6366f1;
      }
      .nx-cal-num {
        font-size: 0.74rem;
        font-weight: 700;
        color: #334155;
      }
      .nx-cal-pill {
        display: block;
        font-size: 0.65rem;
        font-weight: 600;
        padding: 2px 5px;
        border-radius: 5px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .nx-cal-pill--MEETING   { background: #e0e7ff; color: #3730a3; }
      .nx-cal-pill--MILESTONE { background: #fef3c7; color: #b45309; }
      .nx-cal-pill--REMINDER  { background: #dbeafe; color: #1d4ed8; }
      .nx-cal-pill--EVENT     { background: #ede9fe; color: #6d28d9; }
      .nx-cal-pill--HOLIDAY   { background: #e0f2fe; color: #0369a1; }
      .nx-cal-pill--LEAVE     { background: #fee2e2; color: #b91c1c; }

      .nx-ev-item {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
        padding: 11px 13px;
        border-radius: 12px;
        background: #f8fafc;
        border: 1px solid #e6e8f0;
      }

      /* Leave type chips */
      .nx-ltype-badge {
        display: inline-flex;
        align-items: center;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 0.68rem;
        font-weight: 700;
        white-space: nowrap;
      }
      .nx-ltype-REGULAR    { background: #eef2ff; color: #4338ca; }
      .nx-ltype-EMERGENCY  { background: #fef2f2; color: #dc2626; }
      .nx-ltype-HALF_DAY   { background: #fffbeb; color: #b45309; }
      .nx-ltype-PERMISSION { background: #f0f9ff; color: #0369a1; }

      /* Review cards */
      .nx-review-row {
        padding: 14px 16px;
        border-bottom: 1px solid #f1f5f9;
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .nx-review-row:last-child { border-bottom: none; }
      .nx-review-shift {
        font-size: 0.78rem;
        background: #f8fafc;
        border: 1px solid #e6e8f0;
        border-radius: 8px;
        padding: 6px 10px;
        color: #334155;
      }
      .nx-review-next {
        font-size: 0.78rem;
        background: #f5f3ff;
        border-left: 3px solid #6366f1;
        border-radius: 8px;
        padding: 6px 10px;
        color: #3730a3;
      }

      /* Responsive compact calendar on phones */
      @media (max-width: 640px) {
        .nx-cal-grid { gap: 3px; }
        .nx-cal-cell { min-height: 52px; padding: 4px; border-radius: 8px; }
        .nx-cal-cell .nx-cal-pill { font-size: 0; width: 7px; height: 7px; padding: 0; border-radius: 50%; display: inline-block; }
        .nx-cal-legend .nx-cal-pill { font-size: 0.68rem; padding: 3px 8px; border-radius: 999px; display: inline-flex; align-items: center; }
      }
    `;
    document.head.appendChild(style);
  }

  /* ============================================================
     F2 & F11: TWO-SHIFT WORK PROTOCOL + NEXT-DAY TASKS
     ============================================================ */
  function enhanceWorkProtocol() {
    const textarea = document.getElementById("memberWorkDone")
      || document.getElementById("leadWorkDone")
      || document.getElementById("adminWorkDone");
    if (!textarea || document.getElementById("nxShift1")) return;

    const wrap = document.createElement("div");
    wrap.className = "d-flex flex-column gap-2 mb-2";
    wrap.innerHTML = `
      <div class="row g-2">
        <div class="col-sm-6">
          <label class="nx-label mb-1" for="nxShift1"><i class="bi bi-sunrise text-warning me-1"></i>Shift 1 (Morning)</label>
          <textarea id="nxShift1" class="form-control" rows="2" placeholder="What you completed in Shift 1..." style="resize:none;"></textarea>
        </div>
        <div class="col-sm-6">
          <label class="nx-label mb-1" for="nxShift2"><i class="bi bi-sunset text-primary me-1"></i>Shift 2 (Afternoon)</label>
          <textarea id="nxShift2" class="form-control" rows="2" placeholder="What you completed in Shift 2..." style="resize:none;"></textarea>
        </div>
      </div>
      <div>
        <label class="nx-label mb-1" for="nxNextTasks"><i class="bi bi-list-task text-success me-1"></i>Tasks for Next Day <span class="text-muted fw-normal text-lowercase">(optional)</span></label>
        <input id="nxNextTasks" type="text" class="form-control" placeholder="Plan tomorrow's top priorities (optional)..." />
      </div>
    `;

    textarea.style.display = "none";
    textarea.parentNode.insertBefore(wrap, textarea);

    const syncCombined = () => {
      const s1 = (document.getElementById("nxShift1")?.value || "").trim();
      const s2 = (document.getElementById("nxShift2")?.value || "").trim();
      const nt = (document.getElementById("nxNextTasks")?.value || "").trim();
      const parts = [];
      if (s1) parts.push(`Shift 1: ${s1}`);
      if (s2) parts.push(`Shift 2: ${s2}`);
      if (nt) parts.push(`Next Day Tasks: ${nt}`);
      textarea.value = parts.join("\n");
    };

    ["nxShift1", "nxShift2", "nxNextTasks"].forEach(id => {
      document.getElementById(id)?.addEventListener("input", syncCombined);
    });

    // Override daily report submission to send structured shift1_work, shift2_work, next_day_tasks
    const submitFn = async () => {
      const msgEl = document.getElementById("memberWorkMessage")
        || document.getElementById("leadWorkMessage")
        || document.getElementById("adminWorkMessage");
      const s1 = (document.getElementById("nxShift1")?.value || "").trim();
      const s2 = (document.getElementById("nxShift2")?.value || "").trim();
      const nt = (document.getElementById("nxNextTasks")?.value || "").trim();
      if (!s1) {
        if (msgEl) msgEl.innerHTML = `<span class="text-danger">Please enter Shift 1 work details.</span>`;
        return;
      }
      syncCombined();
      try {
        const res = await fetch(`${API_BASE}/api/work/daily`, {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            work_done: textarea.value,
            shift1_work: s1,
            shift2_work: s2,
            next_day_tasks: nt
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (msgEl) msgEl.innerHTML = `<span class="text-danger">${escapeHtml(data.message || "Submission failed")}</span>`;
          return;
        }
        if (msgEl) msgEl.innerHTML = `<span class="text-success"><i class="bi bi-check-circle me-1"></i>${escapeHtml(data.message || "Report submitted")}</span>`;
        document.getElementById("nxShift1").value = "";
        document.getElementById("nxShift2").value = "";
        document.getElementById("nxNextTasks").value = "";
        textarea.value = "";
        if (typeof window.loadMyWorkReports === "function") window.loadMyWorkReports();
        if (typeof window.updateCheckoutBanner === "function") window.updateCheckoutBanner();
      } catch (e) {
        if (msgEl) msgEl.innerHTML = `<span class="text-danger">Network error. Try again.</span>`;
      }
    };

    window.submitMemberDailyReport = submitFn;
    window.submitLeadDailyReport = submitFn;
    window.submitAdminDailyReport = submitFn;
  }

  /* ============================================================
     F7: 4 LEAVE TYPES + PERMISSION TIMES + CANCEL PENDING LEAVE
     ============================================================ */
  function enhanceLeaveForm() {
    const fromEl = document.getElementById("leaveFromDate");
    if (!fromEl || document.getElementById("nxLeaveType")) return;

    const row = fromEl.closest(".row") || fromEl.parentElement;
    const typeWrap = document.createElement("div");
    typeWrap.className = "mb-3";
    typeWrap.innerHTML = `
      <label class="nx-label" for="nxLeaveType">Leave Type</label>
      <select id="nxLeaveType" class="form-select">
        <option value="REGULAR">Regular Leave (1 day)</option>
        <option value="EMERGENCY">Emergency Leave (1 day)</option>
        <option value="HALF_DAY">Half-day Leave (0.5 day)</option>
        <option value="PERMISSION">Permission / Short (time-based, 0 day)</option>
      </select>
      <div id="nxPermTimes" class="row g-2 mt-2" style="display:none;">
        <div class="col-6">
          <label class="nx-label" for="nxPermFrom">From Time</label>
          <input type="time" id="nxPermFrom" class="form-control" />
        </div>
        <div class="col-6">
          <label class="nx-label" for="nxPermTo">To Time</label>
          <input type="time" id="nxPermTo" class="form-control" />
        </div>
      </div>
    `;
    row.parentNode.insertBefore(typeWrap, row);

    const typeSel = document.getElementById("nxLeaveType");
    const permBox = document.getElementById("nxPermTimes");
    typeSel.addEventListener("change", () => {
      permBox.style.display = typeSel.value === "PERMISSION" ? "flex" : "none";
    });
    if (window.NXSelect) window.NXSelect.scanAll();

    // Override applyLeave to include leave_type & permission times
    window.applyLeave = async () => {
      const msg = document.getElementById("leaveMessage");
      const from_date = document.getElementById("leaveFromDate")?.value;
      const to_date = document.getElementById("leaveToDate")?.value;
      const reason = (document.getElementById("leaveReason")?.value || "").trim();
      const leave_type = document.getElementById("nxLeaveType")?.value || "REGULAR";
      const permission_from = document.getElementById("nxPermFrom")?.value || null;
      const permission_to = document.getElementById("nxPermTo")?.value || null;

      if (!from_date || !to_date || !reason) {
        if (msg) msg.innerHTML = `<span class="text-danger">Please fill all required fields.</span>`;
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/api/attendance/apply-leave`, {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ from_date, to_date, reason, leave_type, permission_from, permission_to })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (msg) msg.innerHTML = `<span class="text-danger">${escapeHtml(data.message || "Failed to apply")}</span>`;
          return;
        }
        if (msg) msg.innerHTML = `<span class="text-success">${escapeHtml(data.message || "Leave request submitted.")}</span>`;
        document.getElementById("leaveReason").value = "";
        if (typeof window.loadMyLeaveRequests === "function") window.loadMyLeaveRequests();
        if (typeof window.loadMyLeaveBalance === "function") window.loadMyLeaveBalance();
      } catch (err) {
        if (msg) msg.innerHTML = `<span class="text-danger">Network error.</span>`;
      }
    };
  }

  window.nxCancelLeave = async (leaveId) => {
    const ok = window.AppDialog
      ? await window.AppDialog.confirm({
          title: "Cancel Leave Request",
          message: "Are you sure you want to cancel this pending leave request?",
          confirmText: "Cancel Leave",
          intent: "danger"
        })
      : window.confirm("Cancel this pending leave request?");
    if (!ok) return;

    try {
      const res = await fetch(`${API_BASE}/api/attendance/leave/${leaveId}`, {
        method: "DELETE",
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        window.alert(data.message || "Cannot cancel leave.");
        return;
      }
      if (window.NXRefresh) window.NXRefresh.toast("Leave request cancelled");
      if (typeof window.loadMyLeaveRequests === "function") window.loadMyLeaveRequests();
      if (typeof window.loadMyLeaveBalance === "function") window.loadMyLeaveBalance();
    } catch (e) {
      window.alert("Failed to cancel leave.");
    }
  };

  // Enhance Leave Requests History table to show type badge & Cancel button (for PENDING only)
  function wrapLeaveHistory() {
    const tbody = document.getElementById("myLeaveRequestsBody");
    if (!tbody || isAdmin) return;

    const enhancedLoad = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/attendance/my-leave-requests`, { headers: authHeaders() });
        if (!res.ok) return;
        const rows = await res.json();
        const cols = tbody.closest("table")?.querySelectorAll("thead th").length || 5;
        if (!rows.length) {
          tbody.innerHTML = `<tr><td colspan="${cols}" class="text-center text-muted py-4">No leave requests found</td></tr>`;
          return;
        }
        const typeLabel = { REGULAR: "Regular", EMERGENCY: "Emergency", HALF_DAY: "Half-day", PERMISSION: "Permission" };
        tbody.innerHTML = rows.map(l => {
          const lt = l.leave_type || "REGULAR";
          const applied = new Date(l.applied_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
          const permInfo = lt === "PERMISSION" && l.permission_from
            ? `<div class="small text-muted">${String(l.permission_from).slice(0,5)}–${String(l.permission_to || "").slice(0,5)}</div>` : "";
          const badge = l.status === "PENDING"
            ? `<span class="badge-sys badge-warning">Pending</span>`
            : l.status === "APPROVED"
              ? `<span class="badge-sys badge-success">Approved</span>`
              : `<span class="badge-sys badge-danger">Rejected</span>`;
          const cancelBtn = l.status === "PENDING"
            ? `<button type="button" class="nx-btn nx-btn-outline-danger nx-btn-sm ms-2" onclick="nxCancelLeave(${l.id})">Cancel</button>`
            : `<span class="small text-muted ms-2">${l.status === "APPROVED" ? "Locked" : ""}</span>`;
          if (cols === 4) {
            return `<tr>
              <td class="text-nowrap fw-semibold text-dark">${applied}</td>
              <td class="text-nowrap small">${l.from_date} → ${l.to_date}${permInfo}</td>
              <td class="small text-secondary"><span class="nx-ltype-badge nx-ltype-${lt} me-1">${typeLabel[lt] || lt}</span>${escapeHtml(l.reason)}</td>
              <td class="text-nowrap">${badge}${cancelBtn}</td>
            </tr>`;
          }
          return `<tr>
            <td class="text-nowrap fw-semibold text-dark">${applied}</td>
            <td class="text-nowrap small text-muted">${l.from_date}</td>
            <td class="text-nowrap small text-muted">${l.to_date}${permInfo}</td>
            <td class="small text-secondary"><span class="nx-ltype-badge nx-ltype-${lt} me-1">${typeLabel[lt] || lt}</span>${escapeHtml(l.reason)}</td>
            <td class="text-nowrap">${badge}${cancelBtn}</td>
          </tr>`;
        }).join("");
      } catch (e) { console.error("Enhanced leave history error:", e); }
    };

    window.loadMyLeaveRequests = enhancedLoad;
    setTimeout(enhancedLoad, 400);
  }

  /* ============================================================
     INJECT NEW SIDEBAR TAB & PANEL (Calendar + Review + Blocked)
     ============================================================ */
  function syncSidebarActive(activeId) {
    document.querySelectorAll(".nx-nav .nx-nav-link[data-section]").forEach(l => {
      l.classList.toggle("active", l.getAttribute("data-section") === activeId);
    });
    document.querySelectorAll(".nx-bottom-nav a[href^='#']").forEach(l => {
      l.classList.toggle("active", l.getAttribute("href") === `#${activeId}`);
    });
  }

  function addSidebarTab(id, icon, label) {
    const nav = document.querySelector(".nx-nav");
    if (!nav || nav.querySelector(`[data-section="${id}"]`)) return;
    const link = document.createElement("a");
    link.href = `#${id}`;
    link.className = "nx-nav-link";
    link.setAttribute("data-section", id);
    link.innerHTML = `<i class="bi ${icon}"></i> ${label}`;
    const divider = nav.querySelector(".nx-nav-divider");
    if (divider) nav.insertBefore(link, divider);
    else nav.appendChild(link);

    link.addEventListener("click", (e) => {
      e.preventDefault();
      document.querySelectorAll(".nx-tab-panel").forEach(p => p.classList.toggle("is-active", p.id === id));
      syncSidebarActive(id);
      const titleEl = document.getElementById("adminPageTitle") || document.getElementById("leadPageTitle") || document.getElementById("memberPageTitle");
      if (titleEl) titleEl.textContent = label;
      history.replaceState(null, "", `#${id}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Also add link inside Mobile "More" drawer
    const drawerGrid = document.querySelector(".nx-drawer-grid");
    if (drawerGrid && !drawerGrid.querySelector(`a[href="#${id}"]`)) {
      const a = document.createElement("a");
      a.href = `#${id}`;
      a.className = "nx-drawer-link";
      a.innerHTML = `<i class="bi ${icon} text-primary"></i>${label}`;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        document.getElementById("mobileDrawerBackdrop")?.classList.remove("open");
        document.getElementById("mobileDrawerSheet")?.classList.remove("open");
        link.click();
      });
      drawerGrid.insertBefore(a, drawerGrid.lastElementChild);
    }
  }

  /* ============================================================
     F3 & F4: MEETINGS, MILESTONES, EVENTS & LEAVE CALENDAR TAB
     ============================================================ */
  function buildCalendarTab() {
    const main = document.querySelector("main.nx-main");
    if (!main || document.getElementById("sec-calendar")) return;

    const panel = document.createElement("section");
    panel.id = "sec-calendar";
    panel.className = "nx-tab-panel";
    panel.setAttribute("data-title", "Calendar & Events");
    panel.innerHTML = `
      <div class="nx-card nx-card--accent-indigo">
        <div class="nx-card-header">
          <div class="d-flex align-items-center gap-3">
            <span class="nx-icon-tile nx-icon-tile--indigo" style="width:40px;height:40px;border-radius:12px;"><i class="bi bi-calendar3 fs-5"></i></span>
            <div>
              <h2 class="nx-card-title">Meetings, Events &amp; Leave Calendar</h2>
              <div class="small text-muted">Meetings, milestones, reminders, holidays &amp; team leaves</div>
            </div>
          </div>
          <div class="d-flex flex-wrap align-items-center gap-2">
            ${isAdmin ? `
              <div class="nx-geo-pill form-check form-switch mb-0">
                <label class="form-check-label small" for="nxLeadEventToggle">Allow Leads to Add</label>
                <input class="form-check-input" type="checkbox" id="nxLeadEventToggle" />
              </div>` : ""}
            <input type="month" id="nxCalMonth" class="form-control form-control-sm" style="width:158px;" />
          </div>
        </div>
        <div class="nx-card-body">
          <div class="nx-cal-legend d-flex flex-wrap gap-2 mb-3 small fw-semibold">
            <span class="nx-cal-pill nx-cal-pill--MEETING">Meeting</span>
            <span class="nx-cal-pill nx-cal-pill--MILESTONE">Milestone</span>
            <span class="nx-cal-pill nx-cal-pill--REMINDER">Reminder</span>
            <span class="nx-cal-pill nx-cal-pill--EVENT">Event</span>
            <span class="nx-cal-pill nx-cal-pill--HOLIDAY">Holiday</span>
            <span class="nx-cal-pill nx-cal-pill--LEAVE">Leave</span>
          </div>
          <div class="nx-cal-grid mb-1">
            ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => `<div class="nx-cal-dow">${d}</div>`).join("")}
          </div>
          <div class="nx-cal-grid" id="nxCalGrid"></div>
        </div>
      </div>

      <div class="nx-grid-2" id="nxCalBottomGrid">
        <div class="nx-card" id="nxAddEventCard" style="display:none;">
          <div class="nx-card-header">
            <h2 class="nx-card-title"><i class="bi bi-calendar-plus text-primary"></i> Add Calendar Item</h2>
          </div>
          <div class="nx-card-body">
            <div class="mb-2">
              <label class="nx-label" for="nxEvTitle">Title</label>
              <input id="nxEvTitle" class="form-control" placeholder="e.g. Sprint Review Meeting" />
            </div>
            <div class="row g-2 mb-2">
              <div class="col-sm-4">
                <label class="nx-label" for="nxEvType">Type</label>
                <select id="nxEvType" class="form-select">
                  <option value="MEETING">Meeting</option>
                  <option value="MILESTONE">Milestone</option>
                  <option value="REMINDER">Reminder</option>
                  <option value="EVENT">Event</option>
                </select>
              </div>
              <div class="col-sm-4">
                <label class="nx-label" for="nxEvDate">Date</label>
                <input type="date" id="nxEvDate" class="form-control" />
              </div>
              <div class="col-sm-4">
                <label class="nx-label" for="nxEvTime">Time</label>
                <input type="time" id="nxEvTime" class="form-control" />
              </div>
            </div>
            <div class="mb-3">
              <label class="nx-label" for="nxEvDesc">Notes (optional)</label>
              <textarea id="nxEvDesc" class="form-control" rows="2" placeholder="Agenda, location, or details..."></textarea>
            </div>
            <button type="button" class="nx-btn nx-btn-primary w-100" id="nxSaveEventBtn">
              <i class="bi bi-plus-circle"></i> Add to Calendar
            </button>
            <div id="nxEvMsg" class="small fw-semibold text-center mt-2" role="status"></div>
          </div>
        </div>

        <div class="nx-card">
          <div class="nx-card-header">
            <h2 class="nx-card-title"><i class="bi bi-list-ul text-primary"></i> Upcoming Items This Month</h2>
          </div>
          <div class="nx-card-body d-flex flex-column gap-2" id="nxCalList" style="max-height:360px;overflow-y:auto;">
            <div class="text-center text-muted small py-4">Loading calendar...</div>
          </div>
        </div>
      </div>
    `;
    main.appendChild(panel);
    addSidebarTab("sec-calendar", "bi-calendar3", "Calendar & Events");

    const monthInput = document.getElementById("nxCalMonth");
    monthInput.value = todayISO().slice(0, 7);
    document.getElementById("nxEvDate").value = todayISO();

    monthInput.addEventListener("change", loadCalendarEvents);
    document.getElementById("nxSaveEventBtn")?.addEventListener("click", saveCalendarEvent);
    document.getElementById("nxLeadEventToggle")?.addEventListener("change", async (e) => {
      const nextVal = e.target.checked;
      try {
        const res = await fetch(`${API_BASE}/api/calendar/settings`, {
          method: "PUT",
          headers: authHeaders(),
          body: JSON.stringify({ lead_can_create_events: nextVal })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          e.target.checked = !nextVal;
          const msg = res.status === 404
            ? "Restart backend (node server.js) to enable calendar settings."
            : (data.message || "Failed to update permission");
          if (window.AppDialog?.alert) {
            window.AppDialog.alert({ title: "Calendar Settings Unavailable", message: msg, intent: "warning" });
          } else if (window.NXRefresh) {
            window.NXRefresh.toast(msg);
          }
          return;
        }
        if (window.NXRefresh) window.NXRefresh.toast(data.message || "Permission updated");
      } catch (err) {
        e.target.checked = !nextVal;
        console.error(err);
        if (window.AppDialog?.alert) {
          window.AppDialog.alert({ title: "Connection Error", message: "Could not reach backend server.", intent: "danger" });
        }
      }
    });

    if (window.NXDatePicker) window.NXDatePicker.scanAll();
    if (window.NXSelect) window.NXSelect.scanAll();
    loadCalendarEvents();
  }

  async function saveCalendarEvent() {
    const msg = document.getElementById("nxEvMsg");
    const payload = {
      title: (document.getElementById("nxEvTitle")?.value || "").trim(),
      event_type: document.getElementById("nxEvType")?.value || "EVENT",
      event_date: document.getElementById("nxEvDate")?.value,
      event_time: document.getElementById("nxEvTime")?.value || null,
      description: (document.getElementById("nxEvDesc")?.value || "").trim()
    };
    if (!payload.title || !payload.event_date) {
      if (msg) msg.innerHTML = `<span class="text-danger">Title and date are required.</span>`;
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/calendar/events`, {
        method: "POST", headers: authHeaders(), body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (msg) msg.innerHTML = `<span class="text-danger">${escapeHtml(data.message || "Could not add event")}</span>`;
        return;
      }
      if (msg) msg.innerHTML = `<span class="text-success">Added!</span>`;
      document.getElementById("nxEvTitle").value = "";
      document.getElementById("nxEvDesc").value = "";
      loadCalendarEvents();
    } catch (e) {
      if (msg) msg.innerHTML = `<span class="text-danger">Network error.</span>`;
    }
  }

  window.nxDeleteEvent = async (id) => {
    try {
      await fetch(`${API_BASE}/api/calendar/events/${id}`, { method: "DELETE", headers: authHeaders() });
      loadCalendarEvents();
    } catch (e) { console.error(e); }
  };

  function renderCalendarGrid(month, byDay) {
    const grid = document.getElementById("nxCalGrid");
    if (!grid) return;
    const [y, m] = month.split("-").map(Number);
    const firstDow = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const today = todayISO();

    let cells = "";
    for (let i = 0; i < firstDow; i++) cells += `<div class="nx-cal-cell is-empty"></div>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const items = byDay[key] || [];
      cells += `<div class="nx-cal-cell ${key === today ? "is-today" : ""}">
        <span class="nx-cal-num">${d}</span>
        ${items.slice(0, 3).map(it => `<span class="nx-cal-pill nx-cal-pill--${it.type}" title="${escapeHtml(it.label)}">${escapeHtml(it.label)}</span>`).join("")}
        ${items.length > 3 ? `<span class="small text-muted" style="font-size:0.65rem;">+${items.length - 3} more</span>` : ""}
      </div>`;
    }
    grid.innerHTML = cells;
  }

  async function loadCalendarEvents() {
    const month = document.getElementById("nxCalMonth")?.value || todayISO().slice(0, 7);
    const grid = document.getElementById("nxCalGrid");
    const list = document.getElementById("nxCalList");
    const addCard = document.getElementById("nxAddEventCard");
    const bottomGrid = document.getElementById("nxCalBottomGrid");
    if (!grid) return;

    // Always render the calendar day grid immediately so it is never blank
    renderCalendarGrid(month, {});

    if (bottomGrid) {
      bottomGrid.style.gridTemplateColumns = (addCard && addCard.style.display !== "none") ? "" : "1fr";
    }

    try {
      const res = await fetch(`${API_BASE}/api/calendar/events?month=${month}`, { headers: authHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (list) {
          list.innerHTML = `<div class="text-center text-muted small py-4">
            <i class="bi bi-calendar-x d-block fs-4 opacity-50 mb-2"></i>
            ${res.status === 404
              ? "Calendar API not active yet. Restart the backend server (<code>node server.js</code>) and click Refresh."
              : escapeHtml(err.message || "Could not load calendar events.")}
          </div>`;
        }
        return;
      }
      const data = await res.json();

      const canCreate = !!data.can_create;
      if (addCard) addCard.style.display = canCreate ? "flex" : "none";
      if (bottomGrid) bottomGrid.style.gridTemplateColumns = canCreate ? "" : "1fr";

      const toggle = document.getElementById("nxLeadEventToggle");
      if (toggle) toggle.checked = !!data.lead_can_create_events;

      // Map items by YYYY-MM-DD
      const byDay = {};
      const push = (dateStr, pill) => {
        const key = String(dateStr).slice(0, 10);
        if (!byDay[key]) byDay[key] = [];
        byDay[key].push(pill);
      };

      (data.events || []).forEach(ev => push(ev.event_date, { type: ev.event_type, label: ev.title }));
      (data.holidays || []).forEach(h => push(h.holiday_date, { type: "HOLIDAY", label: h.name || "Holiday" }));
      (data.leaves || []).forEach(l => {
        const cur = new Date(String(l.from_date).slice(0, 10) + "T00:00:00");
        const end = new Date(String(l.to_date).slice(0, 10) + "T00:00:00");
        let guard = 0;
        while (cur <= end && guard++ < 45) {
          const key = `${cur.getFullYear()}-${String(cur.getMonth()+1).padStart(2,"0")}-${String(cur.getDate()).padStart(2,"0")}`;
          push(key, { type: "LEAVE", label: `${l.user_name} (${l.leave_type === "HALF_DAY" ? "½" : l.leave_type === "PERMISSION" ? "P" : "L"})` });
          cur.setDate(cur.getDate() + 1);
        }
      });

      renderCalendarGrid(month, byDay);

      if (list) {
        const rows = (data.events || []).map(ev => `
          <div class="nx-ev-item">
            <div>
              <span class="nx-cal-pill nx-cal-pill--${ev.event_type} mb-1" style="display:inline-block;width:auto;font-size:0.68rem;">${ev.event_type}</span>
              <div class="fw-bold small text-dark">${escapeHtml(ev.title)}</div>
              <div class="small text-muted">${String(ev.event_date).slice(0,10)}${ev.event_time ? " • " + String(ev.event_time).slice(0,5) : ""}</div>
              ${ev.description ? `<div class="small text-secondary mt-1">${escapeHtml(ev.description)}</div>` : ""}
            </div>
            ${canCreate ? `<button type="button" class="nx-btn nx-btn-outline-danger nx-btn-sm" onclick="nxDeleteEvent(${ev.id})" aria-label="Delete event"><i class="bi bi-trash3"></i></button>` : ""}
          </div>
        `).join("");
        list.innerHTML = rows || `<div class="text-center text-muted small py-4"><i class="bi bi-calendar-check d-block fs-4 opacity-50 mb-2"></i>No scheduled events this month.</div>`;
      }
    } catch (err) {
      console.error("Calendar load error:", err);
      if (list) {
        list.innerHTML = `<div class="text-center text-muted small py-4">Cannot reach calendar API. Make sure the backend server is running and click Refresh.</div>`;
      }
    }
  }
  window.loadCalendarEvents = loadCalendarEvents;

  /* ============================================================
     F8: TASK REVIEW & REVIEW ALL (Admin = All, Lead = Project Members)
     ============================================================ */
  function buildReviewTab() {
    if (isMember) return;
    const main = document.querySelector("main.nx-main");
    if (!main || document.getElementById("sec-review")) return;

    const panel = document.createElement("section");
    panel.id = "sec-review";
    panel.className = "nx-tab-panel";
    panel.setAttribute("data-title", "Task Reviews");
    panel.innerHTML = `
      <div class="nx-card nx-card--accent-indigo">
        <div class="nx-card-header">
          <div class="d-flex align-items-center gap-3">
            <span class="nx-icon-tile nx-icon-tile--indigo" style="width:40px;height:40px;border-radius:12px;"><i class="bi bi-check2-square fs-5"></i></span>
            <div>
              <h2 class="nx-card-title">Daily Task Reviews</h2>
              <div class="small text-muted">${isAdmin ? "Review all member tasks & reports" : "Review tasks for your assigned project members"}</div>
            </div>
          </div>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <input type="date" id="nxReviewDate" class="form-control form-control-sm" style="width:152px;" />
            <button type="button" class="nx-btn nx-btn-success nx-btn-sm" id="nxReviewAllBtn">
              <i class="bi bi-check2-all"></i> Review All
            </button>
          </div>
        </div>
        <div class="nx-card-body nx-card-body--flush" id="nxReviewList">
          <div class="text-center text-muted small py-5">Loading review queue...</div>
        </div>
      </div>

      ${isAdmin ? `
      <div class="nx-card nx-card--accent-danger" id="nxBlockedUsersCard">
        <div class="nx-card-header">
          <div class="d-flex align-items-center gap-3">
            <span class="nx-icon-tile nx-icon-tile--rose" style="width:40px;height:40px;border-radius:12px;"><i class="bi bi-person-lock fs-5"></i></span>
            <div>
              <h2 class="nx-card-title">Blocked Check-Ins (Unexcused Absence)</h2>
              <div class="small text-muted">Manually unlock employees blocked due to absent without leave</div>
            </div>
          </div>
        </div>
        <div class="nx-card-body nx-card-body--flush" id="nxBlockedUsersList">
          <div class="text-center text-muted small py-4">Loading...</div>
        </div>
      </div>` : ""}
    `;
    main.appendChild(panel);
    addSidebarTab("sec-review", "bi-check2-square", isAdmin ? "Task Reviews" : "Review Tasks");

    const dateEl = document.getElementById("nxReviewDate");
    dateEl.value = todayISO();
    dateEl.addEventListener("change", loadReviewQueue);
    document.getElementById("nxReviewAllBtn")?.addEventListener("click", async () => {
      try {
        const res = await fetch(`${API_BASE}/api/review/review-all`, {
          method: "POST", headers: authHeaders(), body: JSON.stringify({ date: dateEl.value })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = res.status === 404
            ? "Restart backend (node server.js) to enable task reviews."
            : (data.message || "Failed to review reports");
          if (window.AppDialog?.alert) {
            window.AppDialog.alert({ title: "Review Unavailable", message: msg, intent: "warning" });
          } else if (window.NXRefresh) {
            window.NXRefresh.toast(msg);
          }
          return;
        }
        if (window.NXRefresh) window.NXRefresh.toast(data.message || "All reviewed");
        loadReviewQueue();
      } catch (e) { console.error(e); }
    });

    if (window.NXDatePicker) window.NXDatePicker.scanAll();
    loadReviewQueue();
    if (isAdmin) loadBlockedUsers();
  }

  window.nxReviewOne = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/api/review/${id}`, {
        method: "PATCH", headers: authHeaders(), body: JSON.stringify({})
      });
      const data = await res.json().catch(() => ({}));
      if (window.NXRefresh) window.NXRefresh.toast(data.message || "Reviewed");
      loadReviewQueue();
    } catch (e) { console.error(e); }
  };

  window.nxUnblockUser = async (uid) => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/users/${uid}/unblock-checkin`, {
        method: "POST", headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (window.NXRefresh) window.NXRefresh.toast(data.message || "Check-in unlocked");
      loadBlockedUsers();
    } catch (e) { console.error(e); }
  };

  async function loadBlockedUsers() {
    const box = document.getElementById("nxBlockedUsersList");
    if (!box) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/blocked-users`, { headers: authHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        box.innerHTML = `<div class="text-center text-muted small py-4"><i class="bi bi-exclamation-circle text-warning me-1"></i>${escapeHtml(res.status === 404 ? "Restart backend (node server.js) to load blocked check-ins." : (err.message || "Failed to load blocked employees."))}</div>`;
        return;
      }
      const rows = await res.json();
      if (!rows.length) {
        box.innerHTML = `<div class="text-center text-muted small py-4"><i class="bi bi-check-circle text-success me-1"></i>No blocked employees right now.</div>`;
        return;
      }
      box.innerHTML = rows.map(u => `
        <div class="nx-review-row">
          <div>
            <div class="fw-bold text-dark">${escapeHtml(u.name)} <span class="badge-sys" style="background:#f1f5f9;color:#475569;">${escapeHtml(u.user_id)}</span></div>
            <div class="small text-danger mt-1">${escapeHtml(u.block_reason || "Unexcused absence")}</div>
            <div class="small text-muted">Missed checkouts: ${u.missed_checkout_count || 0}</div>
          </div>
          <button type="button" class="nx-btn nx-btn-success nx-btn-sm" onclick="nxUnblockUser(${u.id})">
            <i class="bi bi-unlock"></i> Unlock Check-In
          </button>
        </div>
      `).join("");
    } catch (e) { console.error(e); }
  }

  async function loadReviewQueue() {
    const list = document.getElementById("nxReviewList");
    const date = document.getElementById("nxReviewDate")?.value || todayISO();
    if (!list) return;
    try {
      const res = await fetch(`${API_BASE}/api/review/daily?date=${date}`, { headers: authHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg = res.status === 404
          ? "Restart backend (node server.js) to activate the Task Reviews API."
          : (err.message || "Could not load review queue.");
        list.innerHTML = `<div class="text-center text-muted small py-5"><i class="bi bi-exclamation-circle text-warning me-1"></i>${escapeHtml(msg)}</div>`;
        return;
      }
      const data = await res.json();
      const rows = data.reports || [];
      if (!rows.length) {
        list.innerHTML = `<div class="text-center text-muted small py-5">No daily reports submitted for ${date}.</div>`;
        return;
      }
      list.innerHTML = rows.map(r => `
        <div class="nx-review-row">
          <div class="flex-grow-1" style="min-width:220px;">
            <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
              <strong class="text-dark">${escapeHtml(r.user_name)}</strong>
              <span class="badge-sys" style="background:#f1f5f9;color:#475569;">${escapeHtml(r.emp_code || r.role)}</span>
              ${r.is_reviewed
                ? `<span class="badge-sys badge-success"><i class="bi bi-check2-circle me-1"></i>Reviewed${r.reviewed_by_name ? " by " + escapeHtml(r.reviewed_by_name) : ""}</span>`
                : `<span class="badge-sys badge-warning">Pending Review</span>`}
            </div>
            <div class="d-flex flex-column gap-1">
              ${r.shift1_work ? `<div class="nx-review-shift"><strong>Shift 1:</strong> ${escapeHtml(r.shift1_work)}</div>` : ""}
              ${r.shift2_work ? `<div class="nx-review-shift"><strong>Shift 2:</strong> ${escapeHtml(r.shift2_work)}</div>` : ""}
              ${(!r.shift1_work && !r.shift2_work && r.work_done) ? `<div class="nx-review-shift">${escapeHtml(r.work_done)}</div>` : ""}
              ${r.next_day_tasks ? `<div class="nx-review-next"><strong>Next Day Tasks:</strong> ${escapeHtml(r.next_day_tasks)}</div>` : ""}
            </div>
          </div>
          <div>
            ${r.is_reviewed
              ? `<span class="text-success small fw-semibold"><i class="bi bi-patch-check-fill fs-5"></i></span>`
              : `<button type="button" class="nx-btn nx-btn-primary nx-btn-sm" onclick="nxReviewOne(${r.id})"><i class="bi bi-check2"></i> Review</button>`}
          </div>
        </div>
      `).join("");
    } catch (e) { console.error("Review queue error:", e); }
  }
  window.loadReviewQueue = loadReviewQueue;

  document.addEventListener("DOMContentLoaded", () => {
    ensureStyles();
    enhanceWorkProtocol();
    enhanceLeaveForm();
    wrapLeaveHistory();
    buildCalendarTab();
    buildReviewTab();

    // Keep strictly ONE panel visible and ONE sidebar link active across static + injected tabs
    document.addEventListener("click", (e) => {
      const clicked = e.target.closest?.(".nx-nav .nx-nav-link[data-section], .nx-bottom-nav a[href^='#'], .nx-drawer-sheet a[href^='#']");
      if (!clicked) return;
      const targetId = clicked.getAttribute("data-section") || (clicked.getAttribute("href") || "").replace("#", "");
      if (!targetId) return;
      setTimeout(() => {
        document.querySelectorAll(".nx-tab-panel").forEach(p => {
          p.classList.toggle("is-active", p.id === targetId);
        });
        syncSidebarActive(targetId);
      }, 0);
    });

    window.addEventListener("hashchange", () => {
      const hashId = (window.location.hash || "").replace("#", "");
      if (!hashId) return;
      document.querySelectorAll(".nx-tab-panel").forEach(p => {
        p.classList.toggle("is-active", p.id === hashId);
      });
      syncSidebarActive(hashId);
    });
  });

  window.NXFeatures = { loadCalendarEvents, loadReviewQueue, loadBlockedUsers };
})();
