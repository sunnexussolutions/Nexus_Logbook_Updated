/* ============================================================
   SUN Nexus — Live Data Refresh Button (Feature 1)
   Re-invokes all available live loader functions on the current
   page, spins smoothly, and shows a subtle non-blocking toast.
   ============================================================ */
(() => {
  if (window.NXRefresh) return;

  const STYLE_ID = "nx-refresh-styles";
  let isRefreshing = false;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .nx-refresh-group {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }

      .nx-last-updated {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 10px;
        border-radius: 999px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        color: #64748b;
        font-family: var(--nx-font-body, 'Inter', sans-serif);
        font-size: 0.74rem;
        font-weight: 500;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }

      .nx-last-updated i {
        color: #10b981;
        font-size: 0.78rem;
      }

      .nx-refresh-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        height: 40px;
        padding: 0 14px;
        border-radius: 12px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        color: #475569;
        font-family: var(--nx-font-body, 'Inter', sans-serif);
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 2px 8px -4px rgba(15, 23, 42, 0.1);
        transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease, transform 0.12s ease;
        white-space: nowrap;
      }

      .nx-refresh-btn:hover {
        background: #eef2ff;
        border-color: rgba(79, 70, 229, 0.35);
        color: #4f46e5;
      }

      .nx-refresh-btn:active {
        transform: scale(0.96);
      }

      .nx-refresh-btn.is-refreshing {
        pointer-events: none;
        color: #4f46e5;
        border-color: rgba(79, 70, 229, 0.35);
        background: #f5f3ff;
      }

      .nx-refresh-btn.is-refreshing i {
        animation: nxSpin 0.75s linear infinite;
      }

      @keyframes nxSpin {
        to { transform: rotate(360deg); }
      }

      .nx-refresh-toast {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 26000;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 10px 16px;
        border-radius: 999px;
        background: #0f172a;
        color: #ffffff;
        font-size: 0.8rem;
        font-weight: 600;
        box-shadow: 0 16px 36px -12px rgba(15, 23, 42, 0.4);
        opacity: 0;
        transform: translateY(10px);
        transition: opacity 0.2s ease, transform 0.2s ease;
        pointer-events: none;
      }

      .nx-refresh-toast.show {
        opacity: 1;
        transform: translateY(0);
      }

      .nx-mobile-updated {
        display: none;
      }

      @media (max-width: 640px) {
        .nx-last-updated {
          display: none;
        }
        .nx-mobile-updated {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px 9px;
          margin: 8px 14px 8px 0;
          border-radius: 999px;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          color: #64748b;
          font-family: var(--nx-font-body, 'Inter', sans-serif);
          font-size: 0.7rem;
          font-weight: 500;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          order: 3;
          align-self: center;
          flex-shrink: 0;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        }
        .nx-mobile-updated i {
          color: #10b981;
          font-size: 0.76rem;
        }
        .nx-refresh-btn {
          width: 42px !important;
          height: 42px !important;
          min-height: 42px !important;
          padding: 0 !important;
          border-radius: 11px !important;
        }
        .nx-refresh-btn .nx-refresh-label {
          display: none;
        }
        .nx-refresh-toast {
          bottom: 84px;
          right: 14px;
          left: 14px;
          justify-content: center;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function showToast(msg, isError = false) {
    ensureStyles();
    let toast = document.getElementById("nxRefreshToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "nxRefreshToast";
      toast.className = "nx-refresh-toast";
      toast.setAttribute("role", "status");
      document.body.appendChild(toast);
    }
    toast.innerHTML = isError
      ? `<i class="bi bi-exclamation-circle text-warning"></i><span>${msg}</span>`
      : `<i class="bi bi-check-circle-fill" style="color:#34d399;"></i><span>${msg}</span>`;
    toast.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove("show"), 2000);
  }

  const LOADER_NAMES = [
    // Portal live refreshers
    "refreshAdminLiveData", "refreshLeadLiveData", "refreshMemberLiveData",
    // Admin dashboard
    "loadDashboard", "loadSummary", "loadTodayAttendance", "loadAttendance",
    "loadShifts", "loadHolidays", "loadLateUsers", "loadOfficeSettings",
    "loadEarlyCheckouts", "loadOvertime", "loadWorkReports", "loadWeeklyReports",
    "loadLeaveRequests", "loadMissedCheckouts", "loadProjects", "loadAdminStatus",
    "loadEmployees",
    // Team Lead & Member
    "loadMyStatus", "loadMyAttendanceHistory", "loadMyAttendancePercentage",
    "loadMyProjectStats", "loadNotifications", "loadMyLeaveBalance",
    "loadMyLeaveRequests", "loadMyWorkReports", "loadMyWeeklyReports",
    "loadMemberProjects", "loadMembers", "checkWeeklyReportStatus",
    "updateCheckoutBanner",
    // Feature loaders (added in subsequent steps)
    "loadTomorrowTasks", "loadCalendarEvents", "loadReviewQueue"
  ];

  function formatNow() {
    return new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  }

  function updateTimestampUI(timeStr) {
    const html = `<i class="bi bi-check2-circle"></i><span>Updated ${timeStr}</span>`;
    const label = document.getElementById("nxLastUpdatedLabel");
    if (label) {
      label.innerHTML = html;
      label.title = `Last refreshed at ${timeStr}`;
    }
    const mobileLabel = document.getElementById("nxMobileUpdatedLabel");
    if (mobileLabel) {
      mobileLabel.innerHTML = html;
      mobileLabel.title = `Last refreshed at ${timeStr}`;
    }
    document.querySelectorAll(".nx-refresh-btn").forEach(btn => {
      btn.title = `Refresh live data (last updated ${timeStr})`;
    });
  }

  async function refreshAll(btn) {
    if (isRefreshing) return;
    isRefreshing = true;
    document.querySelectorAll(".nx-refresh-btn").forEach(b => b.classList.add("is-refreshing"));
    if (btn) btn.setAttribute("aria-busy", "true");

    try {
      const fns = LOADER_NAMES
        .map(name => window[name])
        .filter(fn => typeof fn === "function");

      const uniqueFns = [...new Set(fns)];
      if (uniqueFns.length === 0) {
        window.location.reload();
        return;
      }

      await Promise.allSettled(uniqueFns.map(fn => Promise.resolve().then(() => fn())));
      const now = formatNow();
      try { sessionStorage.setItem(`nx_last_refresh_${location.pathname}`, now); } catch (_) {}
      updateTimestampUI(now);
      showToast(`Live data refreshed • ${now}`);
    } catch (err) {
      console.error("Live refresh error:", err);
      showToast("Some data could not be refreshed", true);
    } finally {
      setTimeout(() => {
        document.querySelectorAll(".nx-refresh-btn").forEach(b => {
          b.classList.remove("is-refreshing");
          b.removeAttribute("aria-busy");
        });
        isRefreshing = false;
      }, 320);
    }
  }

  function injectButton() {
    ensureStyles();
    const tools = document.querySelector(".nx-topbar-tools");
    if (!tools || tools.querySelector(".nx-refresh-btn")) return;

    const group = document.createElement("div");
    group.className = "nx-refresh-group";

    const ts = document.createElement("span");
    ts.id = "nxLastUpdatedLabel";
    ts.className = "nx-last-updated";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nx-refresh-btn";
    btn.title = "Refresh live data";
    btn.setAttribute("aria-label", "Refresh live data");
    btn.innerHTML = `<i class="bi bi-arrow-clockwise"></i><span class="nx-refresh-label">Refresh</span>`;
    btn.addEventListener("click", () => refreshAll(btn));

    group.appendChild(ts);
    group.appendChild(btn);
    tools.insertBefore(group, tools.firstChild);

    // Also place a mobile-only timestamp pill in Row 2 beside page title / Operational badge
    const titleWrap = document.querySelector(".nx-page-title-wrap");
    if (titleWrap && !document.getElementById("nxMobileUpdatedLabel")) {
      const mTs = document.createElement("span");
      mTs.id = "nxMobileUpdatedLabel";
      mTs.className = "nx-mobile-updated";
      titleWrap.appendChild(mTs);
    }

    const initial = formatNow();
    try { sessionStorage.setItem(`nx_last_refresh_${location.pathname}`, initial); } catch (_) {}
    updateTimestampUI(initial);
  }

  document.addEventListener("DOMContentLoaded", injectButton);

  window.NXRefresh = { refresh: refreshAll, toast: showToast };
})();
