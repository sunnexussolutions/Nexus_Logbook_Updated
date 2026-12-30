/* ============================================================
   SUN Nexus — Mobile-Only Radial Check-In Experience
   Shown strictly on phones (<= 640px) across Admin, Team Lead,
   and Member consoles. Desktop layout is completely untouched.
   Delegates directly to the portal's real check-in/out buttons
   and mirrors live status via MutationObserver.
   ============================================================ */
(() => {
  if (window.NXMobileCheckIn) return;

  const STYLE_ID = "nx-mci-styles";
  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const STATUS_META = {
    PRESENT:    { label: "PRESENT",    color: "#10b981", ring: 100, btn: "Done",      mode: "done" },
    CHECKED_IN: { label: "CHECKED_IN", color: "#2563eb", ring: 0,   btn: "Check-Out", mode: "out"  },
    ABSENT:     { label: "ABSENT",     color: "#ef4444", ring: 0,   btn: "Check-In",  mode: "in"   },
    HOLIDAY:    { label: "HOLIDAY",    color: "#0ea5e9", ring: 100, btn: "Holiday",   mode: "done" },
    ON_LEAVE:   { label: "ON_LEAVE",   color: "#7c3aed", ring: 100, btn: "On Leave",  mode: "done" },
    LATE:       { label: "LATE",       color: "#d97706", ring: 0,   btn: "Check-Out", mode: "out"  },
    PAUSED:     { label: "PAUSED",     color: "#f59e0b", ring: 100, btn: "Paused",    mode: "done" }
  };

  function getApiBase() {
    return ["", "localhost", "127.0.0.1"].includes(window.location.hostname)
      ? "http://127.0.0.1:5000"
      : "https://nexus-logbook-updated.vercel.app";
  }

  function formatHM(isoOrTime) {
    if (!isoOrTime) return "--:--";
    const d = new Date(isoOrTime);
    if (!isNaN(d.getTime())) {
      return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
    }
    const m = /^(\d{1,2}:\d{2})/.exec(String(isoOrTime).trim());
    return m ? m[1] : "--:--";
  }

  function formatDuration(ms) {
    if (!ms || ms < 0) return "--:--";
    const totalMin = Math.floor(ms / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function parseShiftTimeToday(tStr) {
    if (!tStr) return null;
    const m = /^(\d{1,2}):(\d{2})/.exec(String(tStr).trim());
    if (!m) return null;
    const d = new Date();
    d.setHours(parseInt(m[1], 10), parseInt(m[2], 10), 0, 0);
    return d.getTime();
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .nx-mci-root {
        display: none;
      }

      @media (max-width: 640px) {
        .nx-mci-root {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 0 2px 4px;
        }

        /* Hide the old duplicate Daily Attendance card ONLY on phones */
        .nx-mci-replaced-card {
          display: none !important;
        }

        .nx-mci-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 2px;
        }

        .nx-mci-month {
          font-family: var(--nx-font-display, 'Outfit', 'Inter', sans-serif);
          font-size: 0.92rem;
          font-weight: 600;
          color: #475569;
        }

        .nx-mci-badge {
          font-size: 0.72rem;
          font-weight: 700;
          color: #4f46e5;
          background: #eef2ff;
          padding: 4px 10px;
          border-radius: 999px;
        }

        /* Horizontal Date Strip */
        .nx-mci-strip {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding: 2px 2px 4px;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
        }
        .nx-mci-strip::-webkit-scrollbar { display: none; }

        .nx-mci-day {
          flex: 0 0 auto;
          width: 44px;
          height: 54px;
          border-radius: 14px;
          background: #ffffff;
          border: 1.5px solid #e6e8f0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 1px;
          color: #334155;
          box-shadow: 0 2px 8px -4px rgba(15, 23, 42, 0.08);
        }

        .nx-mci-day-num {
          font-family: var(--nx-font-display, 'Outfit', 'Inter', sans-serif);
          font-size: 0.98rem;
          font-weight: 700;
          line-height: 1.1;
        }

        .nx-mci-day-name {
          font-size: 0.68rem;
          font-weight: 500;
          color: #64748b;
        }

        .nx-mci-day.is-today {
          border-color: #4f46e5;
          background: #f5f3ff;
          color: #4338ca;
          box-shadow: 0 6px 16px -8px rgba(79, 70, 229, 0.45);
        }
        .nx-mci-day.is-today .nx-mci-day-name {
          color: #4f46e5;
          font-weight: 600;
        }

        /* Status Card */
        .nx-mci-status-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          background: #ffffff;
          border: 1px solid #e6e8f0;
          border-radius: 16px;
          padding: 11px 13px;
          box-shadow: 0 8px 24px -18px rgba(15, 23, 42, 0.16);
        }

        .nx-mci-status-left {
          display: flex;
          align-items: center;
          gap: 11px;
          min-width: 0;
        }

        .nx-mci-pin {
          width: 34px;
          height: 34px;
          border-radius: 11px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          color: #475569;
          font-size: 1rem;
          flex-shrink: 0;
        }

        .nx-mci-status-title {
          font-family: var(--nx-font-display, 'Outfit', 'Inter', sans-serif);
          font-size: 0.92rem;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.2;
        }

        .nx-mci-status-line {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-top: 2px;
          font-size: 0.78rem;
          font-weight: 600;
          color: #64748b;
        }

        .nx-mci-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          display: inline-block;
        }

        .nx-mci-sync-btn {
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #334155;
          font-size: 0.74rem;
          font-weight: 600;
          padding: 6px 12px;
          border-radius: 10px;
          cursor: pointer;
          flex-shrink: 0;
          outline: none;
          box-shadow: none;
          transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
        }
        .nx-mci-sync-btn:hover,
        .nx-mci-sync-btn:active {
          background: #eef2ff;
          border-color: rgba(79, 70, 229, 0.4);
          color: #4f46e5;
        }
        .nx-mci-sync-btn:focus-visible {
          box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.18);
          border-color: #4f46e5;
        }

        /* Centerpiece Radial Ring + Button */
        .nx-mci-dial-wrap {
          position: relative;
          width: 212px;
          height: 212px;
          margin: 2px auto;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .nx-mci-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          transform: rotate(-90deg);
          pointer-events: none;
        }

        .nx-mci-btn {
          position: relative;
          z-index: 2;
          width: 138px;
          height: 138px;
          border-radius: 50%;
          border: none;
          background: linear-gradient(145deg, #5b52f0 0%, #4338ca 100%);
          color: #ffffff;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 5px;
          font-family: var(--nx-font-display, 'Outfit', 'Inter', sans-serif);
          font-size: 1.22rem;
          font-weight: 700;
          letter-spacing: -0.02em;
          box-shadow: 0 16px 34px -12px rgba(79, 70, 229, 0.55), 0 0 0 8px rgba(79, 70, 229, 0.06);
          cursor: pointer;
          outline: none;
          transition: transform 0.14s ease, box-shadow 0.2s ease, background 0.2s ease;
        }

        .nx-mci-btn:active:not(:disabled) {
          transform: scale(0.95);
        }

        .nx-mci-btn i {
          font-size: 1.35rem;
          opacity: 0.9;
        }

        .nx-mci-btn.mode-out {
          background: linear-gradient(145deg, #f43f5e 0%, #dc2626 100%);
          box-shadow: 0 18px 38px -12px rgba(220, 38, 38, 0.5), 0 0 0 10px rgba(220, 38, 38, 0.07);
        }

        .nx-mci-btn.mode-done,
        .nx-mci-btn:disabled {
          background: linear-gradient(145deg, #10b981 0%, #059669 100%);
          box-shadow: 0 16px 32px -12px rgba(16, 185, 129, 0.45), 0 0 0 10px rgba(16, 185, 129, 0.07);
          cursor: default;
        }

        /* 3 Stat Cards */
        .nx-mci-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
        }

        .nx-mci-stat {
          background: #ffffff;
          border: 1px solid #e6e8f0;
          border-radius: 15px;
          padding: 10px 10px;
          box-shadow: 0 6px 20px -16px rgba(15, 23, 42, 0.14);
          display: flex;
          flex-direction: column;
          gap: 5px;
          min-width: 0;
        }

        .nx-mci-stat-ico {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 0.85rem;
          color: #ffffff;
        }
        .nx-mci-stat-ico--in  { background: #f59e0b; }
        .nx-mci-stat-ico--out { background: #ef4444; }
        .nx-mci-stat-ico--hrs { background: #6366f1; }

        .nx-mci-stat-val {
          font-family: var(--nx-font-display, 'Outfit', 'Inter', sans-serif);
          font-size: 1rem;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          color: #0f172a;
          line-height: 1.1;
        }

        .nx-mci-stat-lbl {
          font-size: 0.72rem;
          font-weight: 500;
          color: #64748b;
        }

        /* Work Protocol Quick Row */
        .nx-mci-proto {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          background: #ffffff;
          border: 1px solid #e6e8f0;
          border-radius: 18px;
          padding: 13px 14px;
          box-shadow: 0 8px 24px -18px rgba(15, 23, 42, 0.16);
        }

        .nx-mci-proto-left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }

        .nx-mci-proto-title {
          font-family: var(--nx-font-display, 'Outfit', 'Inter', sans-serif);
          font-size: 0.88rem;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.2;
        }

        .nx-mci-req {
          display: inline-block;
          margin-top: 3px;
          font-size: 0.62rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          color: #475569;
          background: #f1f5f9;
          border-radius: 6px;
          padding: 2px 6px;
        }

        .nx-mci-proto-btn {
          border: 1px solid #e2e8f0;
          background: #ffffff;
          color: #0f172a;
          font-size: 0.74rem;
          font-weight: 600;
          padding: 8px 11px;
          border-radius: 11px;
          white-space: nowrap;
          cursor: pointer;
          flex-shrink: 0;
        }
        .nx-mci-proto-btn:active { background: #f5f3ff; border-color: #c7d2fe; }
      }
    `;
    document.head.appendChild(style);
  }

  function buildStripHTML() {
    const today = new Date();
    const cells = [];
    for (let offset = -3; offset <= 5; offset++) {
      const d = new Date(today);
      d.setDate(today.getDate() + offset);
      const isToday = offset === 0;
      cells.push(`
        <div class="nx-mci-day${isToday ? " is-today" : ""}">
          <span class="nx-mci-day-num">${d.getDate()}</span>
          <span class="nx-mci-day-name">${DAYS[d.getDay()]}</span>
        </div>
      `);
    }
    return cells.join("");
  }

  function parseStatus(el) {
    if (!el) return "ABSENT";
    const txt = (el.textContent || "").toUpperCase();
    for (const key of Object.keys(STATUS_META)) {
      if (txt.includes(key)) return key;
    }
    return "ABSENT";
  }

  function mount() {
    const isAdmin = (localStorage.getItem("role") || "").toUpperCase() === "ADMIN";
    const statusEl = document.getElementById(isAdmin ? "adminStatusText" : "statusText");
    const checkInBtn = document.getElementById(isAdmin ? "adminCheckInBtn" : "checkInBtn");
    const checkOutBtn = document.getElementById(isAdmin ? "adminCheckOutBtn" : "checkOutBtn");
    if (!statusEl || !checkInBtn || !checkOutBtn) return;
    if (document.getElementById("nxMciRoot")) return;

    const origCard = statusEl.closest(".nx-card");
    if (!origCard || !origCard.parentNode) return;

    ensureStyles();
    origCard.classList.add("nx-mci-replaced-card");

    const now = new Date();
    const monthLabel = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
    const circ = 2 * Math.PI * 98; // r = 98

    const root = document.createElement("div");
    root.id = "nxMciRoot";
    root.className = "nx-mci-root";
    root.innerHTML = `
      <div class="nx-mci-top">
        <span class="nx-mci-badge"><i class="bi bi-clock me-1"></i>IST Synced</span>
        <span class="nx-mci-month">${monthLabel}</span>
      </div>

      <div class="nx-mci-strip" id="nxMciStrip">${buildStripHTML()}</div>

      <div class="nx-mci-status-card">
        <div class="nx-mci-status-left">
          <span class="nx-mci-pin"><i class="bi bi-geo-alt"></i></span>
          <div>
            <div class="nx-mci-status-title">Location Ready</div>
            <div class="nx-mci-status-line">
              <span>Status:</span>
              <span class="nx-mci-dot" id="nxMciDot" style="background:#ef4444;"></span>
              <span id="nxMciStatusText">ABSENT</span>
            </div>
          </div>
        </div>
        <button type="button" class="nx-mci-sync-btn" id="nxMciSyncBtn">Refresh</button>
      </div>

      <div class="nx-mci-dial-wrap">
        <svg class="nx-mci-svg" viewBox="0 0 246 246" aria-hidden="true">
          <circle cx="123" cy="123" r="114" fill="none" stroke="rgba(79,70,229,0.22)" stroke-width="1.2" stroke-dasharray="4 5" />
          <circle cx="123" cy="123" r="98" fill="none" stroke="rgba(79,70,229,0.12)" stroke-width="10" />
          <circle id="nxMciArc" cx="123" cy="123" r="98" fill="none" stroke="#6366f1" stroke-width="10" stroke-linecap="round"
                  stroke-dasharray="${circ}" stroke-dashoffset="${circ}"
                  style="transition: stroke-dashoffset 0.55s ease, stroke 0.25s ease;" />
        </svg>
        <button type="button" class="nx-mci-btn" id="nxMciActionBtn">
          <i class="bi bi-box-arrow-in-right" id="nxMciBtnIcon"></i>
          <span id="nxMciBtnLabel">Check-In</span>
        </button>
      </div>
      <div id="nxMciMsg" class="small fw-semibold text-center" role="status" style="min-height:18px;"></div>

      <div class="nx-mci-stats">
        <div class="nx-mci-stat">
          <span class="nx-mci-stat-ico nx-mci-stat-ico--in"><i class="bi bi-clock"></i></span>
          <div class="nx-mci-stat-val" id="nxMciIn">--:--</div>
          <div class="nx-mci-stat-lbl">Check-In</div>
        </div>
        <div class="nx-mci-stat">
          <span class="nx-mci-stat-ico nx-mci-stat-ico--out"><i class="bi bi-clock-history"></i></span>
          <div class="nx-mci-stat-val" id="nxMciOut">--:--</div>
          <div class="nx-mci-stat-lbl">Check-Out</div>
        </div>
        <div class="nx-mci-stat">
          <span class="nx-mci-stat-ico nx-mci-stat-ico--hrs"><i class="bi bi-hourglass-split"></i></span>
          <div class="nx-mci-stat-val" id="nxMciHrs">--:--</div>
          <div class="nx-mci-stat-lbl">Total Hours</div>
        </div>
      </div>

      <div class="nx-mci-proto">
        <div class="nx-mci-proto-left">
          <i class="bi bi-pencil-square fs-5 text-secondary"></i>
          <div>
            <div class="nx-mci-proto-title">Work Protocol</div>
            <span class="nx-mci-req">REQUIRED</span>
          </div>
        </div>
        <button type="button" class="nx-mci-proto-btn" id="nxMciProtoBtn">Submit Today's Protocol</button>
      </div>
    `;

    origCard.parentNode.insertBefore(root, origCard);

    // Center today's date chip horizontally
    const todayChip = root.querySelector(".nx-mci-day.is-today");
    const strip = document.getElementById("nxMciStrip");
    if (todayChip && strip) {
      strip.scrollLeft = Math.max(0, todayChip.offsetLeft - strip.clientWidth / 2 + todayChip.clientWidth / 2);
    }

    let shiftState = { checkInMs: null, checkOutMs: null, shiftStartMs: null, shiftEndMs: null };

    async function fetchTodayTimes() {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const res = await fetch(`${getApiBase()}/api/attendance/today`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        shiftState.checkInMs = data.check_in ? new Date(data.check_in).getTime() : null;
        shiftState.checkOutMs = data.check_out ? new Date(data.check_out).getTime() : null;
        shiftState.shiftStartMs = parseShiftTimeToday(data.shift_start || data.check_in_time);
        shiftState.shiftEndMs = parseShiftTimeToday(data.shift_end || data.check_out_time);

        const inEl = document.getElementById("nxMciIn");
        const outEl = document.getElementById("nxMciOut");
        if (inEl) inEl.textContent = formatHM(data.check_in);
        if (outEl) outEl.textContent = formatHM(data.check_out);
        syncFromDom();
      } catch (e) { /* keep 0% gracefully */ }
    }

    function computeShiftPercent(key) {
      if (key === "ABSENT") return 0;
      if (key === "PRESENT" || key === "HOLIDAY" || key === "ON_LEAVE" || key === "PAUSED") return 100;
      // Active shift (CHECKED_IN or LATE): compute % from check-in to shift end (or 8h fallback)
      const now = Date.now();
      const start = shiftState.checkInMs || shiftState.shiftStartMs;
      if (!start) return 0;
      const defaultDur = 8 * 60 * 60 * 1000;
      const end = (shiftState.shiftEndMs && shiftState.shiftEndMs > start)
        ? shiftState.shiftEndMs
        : start + defaultDur;
      const total = Math.max(1, end - start);
      return Math.max(0, Math.min(100, ((now - start) / total) * 100));
    }

    const syncFromDom = () => {
      const key = parseStatus(statusEl);
      const meta = STATUS_META[key] || STATUS_META.ABSENT;
      const pct = computeShiftPercent(key);
      const dot = document.getElementById("nxMciDot");
      const st = document.getElementById("nxMciStatusText");
      const btn = document.getElementById("nxMciActionBtn");
      const lbl = document.getElementById("nxMciBtnLabel");
      const ico = document.getElementById("nxMciBtnIcon");
      const arc = document.getElementById("nxMciArc");
      const hrsEl = document.getElementById("nxMciHrs");

      if (dot) dot.style.background = meta.color;
      if (st) st.textContent = meta.label;
      if (lbl) lbl.textContent = meta.btn;
      if (arc) {
        arc.style.strokeDashoffset = String(circ * (1 - pct / 100));
        arc.style.stroke = meta.mode === "out" ? "#f43f5e" : (meta.mode === "done" ? "#10b981" : "#6366f1");
      }
      if (hrsEl) {
        if (shiftState.checkInMs && shiftState.checkOutMs) {
          hrsEl.textContent = formatDuration(shiftState.checkOutMs - shiftState.checkInMs);
        } else if (shiftState.checkInMs && (key === "CHECKED_IN" || key === "LATE")) {
          hrsEl.textContent = formatDuration(Date.now() - shiftState.checkInMs);
        } else {
          hrsEl.textContent = "--:--";
        }
      }
      if (btn) {
        btn.classList.remove("mode-out", "mode-done");
        if (meta.mode === "out") btn.classList.add("mode-out");
        if (meta.mode === "done") btn.classList.add("mode-done");
        btn.disabled = meta.mode === "done";
      }
      if (ico) {
        ico.className = meta.mode === "out"
          ? "bi bi-box-arrow-right"
          : (meta.mode === "done" ? "bi bi-check2-circle" : "bi bi-box-arrow-in-right");
      }
    };

    document.getElementById("nxMciActionBtn")?.addEventListener("click", () => {
      const key = parseStatus(statusEl);
      if (key === "ABSENT" && !checkInBtn.disabled) {
        checkInBtn.click();
      } else if ((key === "CHECKED_IN" || key === "LATE") && !checkOutBtn.disabled) {
        checkOutBtn.click();
      }
      setTimeout(() => { fetchTodayTimes(); syncFromDom(); }, 600);
    });

    document.getElementById("nxMciSyncBtn")?.addEventListener("click", () => {
      if (window.NXRefresh?.run) window.NXRefresh.run();
      fetchTodayTimes();
    });

    document.getElementById("nxMciProtoBtn")?.addEventListener("click", () => {
      const target = document.getElementById("nxShift1")
        || document.getElementById("memberWorkDone")
        || document.getElementById("leadWorkDone")
        || document.getElementById("adminWorkDone");
      const card = target?.closest(".nx-card");
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.style.boxShadow = "0 0 0 3px rgba(79,70,229,0.28)";
        setTimeout(() => { card.style.boxShadow = ""; }, 1200);
      }
    });

    // Mirror check-in / check-out feedback messages (e.g. work report required, strict shift, geo-fence)
    const msgSrc = document.getElementById(isAdmin ? "adminAttendanceMessage" : "message");
    const msgDst = document.getElementById("nxMciMsg");
    const syncMsg = () => {
      if (!msgSrc || !msgDst) return;
      msgDst.innerHTML = msgSrc.innerHTML;
    };
    if (msgSrc && msgDst) {
      const msgObs = new MutationObserver(syncMsg);
      msgObs.observe(msgSrc, { childList: true, subtree: true, characterData: true });
      syncMsg();
    }

    // Observe status text updates
    const obs = new MutationObserver(syncFromDom);
    obs.observe(statusEl, { childList: true, subtree: true, characterData: true });
    obs.observe(checkInBtn, { attributes: true, attributeFilter: ["disabled"] });
    obs.observe(checkOutBtn, { attributes: true, attributeFilter: ["disabled"] });
    syncFromDom();
    fetchTodayTimes();
    // Advance progress ring locally every 60s (zero network calls)
    setInterval(syncFromDom, 60000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(mount, 120));
  } else {
    setTimeout(mount, 120);
  }

  window.NXMobileCheckIn = { mount };
})();
