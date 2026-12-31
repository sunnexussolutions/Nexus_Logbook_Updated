/* ============================================================
   SUN Nexus — Global Table Data UI Enhancer
   Automatically applies the Workforce Roster aesthetic across
   ALL tables in Admin, Team Lead, and Member portals:
   - Monospace ID pills (.nx-id-pill)
   - 2-letter pastel avatar tiles + Title Case names
   - Hairline-bordered dot status/role pills (.nx-dot-pill)
   Idempotent: never double-wraps already-styled cells.
   ============================================================ */
(() => {
  if (window.NXTableUI) return;

  const PALETTES = [
    ["#eef2ff", "#4338ca", "#c7d2fe"],
    ["#ecfdf5", "#047857", "#a7f3d0"],
    ["#f0f9ff", "#0369a1", "#bae6fd"],
    ["#f5f3ff", "#6d28d9", "#ddd6fe"],
    ["#fffbeb", "#b45309", "#fde68a"],
    ["#fef2f2", "#be123c", "#fecdd3"]
  ];

  const STATUS_PILLS = {
    PRESENT:         ["nx-dot-pill--green",  "Present"],
    CHECKED_IN:      ["nx-dot-pill--indigo", "Checked In"],
    ABSENT:          ["nx-dot-pill--rose",   "Absent"],
    LATE:            ["nx-dot-pill--amber",  "Late"],
    ON_LEAVE:        ["nx-dot-pill--indigo", "On Leave"],
    HOLIDAY:         ["nx-dot-pill--slate",  "Holiday"],
    MISSED_CHECKOUT: ["nx-dot-pill--amber",  "Missed Checkout"],
    "MISSED CHECKOUT": ["nx-dot-pill--amber", "Missed Checkout"],
    SUBMITTED:       ["nx-dot-pill--green",  "Submitted"],
    "NOT SUBMITTED": ["nx-dot-pill--rose",   "Not Submitted"],
    PENDING:         ["nx-dot-pill--amber",  "Pending"],
    APPROVED:        ["nx-dot-pill--green",  "Approved"],
    REJECTED:        ["nx-dot-pill--rose",   "Rejected"],
    CANCELLED:       ["nx-dot-pill--slate",  "Cancelled"],
    PAUSED:          ["nx-dot-pill--rose",   "Paused"],
    ACTIVE:          ["nx-dot-pill--green",  "Active"],
    ASSIGNED:        ["nx-dot-pill--amber",  "Assigned"],
    FREE:            ["nx-dot-pill--green",  "Free"],
    COMPLETED:       ["nx-dot-pill--green",  "Completed"],
    ONGOING:         ["nx-dot-pill--indigo", "Ongoing"],
    ADMIN:           ["nx-dot-pill--indigo", "Admin"],
    TEAM_LEAD:       ["nx-dot-pill--amber",  "Team Lead"],
    "TEAM LEAD":     ["nx-dot-pill--amber",  "Team Lead"],
    MEMBER:          ["nx-dot-pill--slate",  "Member"],
    REGULAR:         ["nx-dot-pill--indigo", "Regular"],
    EMERGENCY:       ["nx-dot-pill--rose",   "Emergency"],
    HALF_DAY:        ["nx-dot-pill--amber",  "Half-Day"],
    PERMISSION:      ["nx-dot-pill--slate",  "Permission"]
  };

  function hashStr(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toTitleName(raw) {
    return String(raw || "")
      .replace(/\.([a-zA-Z])/g, ". $1")
      .trim()
      .split(/\s+/)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  function getInitials(raw) {
    const parts = String(raw || "?").replace(/\./g, " ").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function isPlainCell(td) {
    if (!td || td.getAttribute("data-nx-tui") === "1") return false;
    if (td.querySelector(".nx-id-pill, .nx-cell-user, .nx-dot-pill, button, input, select, textarea, a, .progress, .progress-mini, .spinner-border")) {
      return false;
    }
    return true;
  }

  function formatIsoDate(iso, withYear = true) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      ...(withYear ? { year: "numeric" } : {})
    });
  }

  function enhanceTable(table) {
    if (!table || !table.tHead || !table.tBodies.length) return;
    const headerRow = table.tHead.rows[0];
    if (!headerRow) return;

    const headers = Array.from(headerRow.cells).map(th => (th.textContent || "").trim().toLowerCase());

    Array.from(table.tBodies).forEach(tbody => {
      Array.from(tbody.rows).forEach(tr => {
        if (tr.cells.length !== headers.length) return; // skip colspan loading/empty rows

        Array.from(tr.cells).forEach((td, idx) => {
          if (!isPlainCell(td)) return;
          const h = headers[idx] || "";
          const raw = (td.textContent || "").replace(/\s+/g, " ").trim();
          if (!raw || raw === "-" || raw === "—") return;

          // 0) Raw ISO date ranges (e.g. "2026-10-11T18:30:00.000Z to 2026-10-17T18:30:00.000Z")
          const rangeMatch = /^(\d{4}-\d{2}-\d{2}T[\d:.]+Z)\s*(?:to|-|–)\s*(\d{4}-\d{2}-\d{2}T[\d:.]+Z)$/i.exec(raw);
          if (rangeMatch) {
            const s = formatIsoDate(rangeMatch[1], false);
            const e = formatIsoDate(rangeMatch[2], true);
            td.innerHTML = `
              <span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:9px;background:#f8fafc;border:1px solid #e2e8f0;color:#334155;font-size:0.76rem;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums;">
                <i class="bi bi-calendar3" style="color:#6366f1;font-size:0.72rem;"></i>
                <span>${escapeHtml(s)} – ${escapeHtml(e)}</span>
              </span>
            `;
            td.style.whiteSpace = "nowrap";
            td.setAttribute("data-nx-tui", "1");
            return;
          }

          // 0b) Single raw ISO timestamp (e.g. "2026-10-11T18:30:00.000Z")
          if (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/i.test(raw)) {
            td.innerHTML = `<span style="color:#475569;font-size:0.8rem;font-weight:500;white-space:nowrap;font-variant-numeric:tabular-nums;">${escapeHtml(formatIsoDate(raw, true))}</span>`;
            td.style.whiteSpace = "nowrap";
            td.setAttribute("data-nx-tui", "1");
            return;
          }

          // 1) Employee / User ID codes (e.g. ADMIN001, TM028, TL031, PRJ-085)
          if (
            (h.includes("id") || h.includes("code")) &&
            /^[A-Z]{2,6}-?\d{2,6}$/i.test(raw)
          ) {
            td.innerHTML = `<span class="nx-id-pill">${escapeHtml(raw.toUpperCase())}</span>`;
            td.style.whiteSpace = "nowrap";
            td.setAttribute("data-nx-tui", "1");
            return;
          }

          // 2) Status / Role / Attendance / Leave Type / Report Status pills
          const upper = raw.toUpperCase();
          if (STATUS_PILLS[upper]) {
            const [cls, label] = STATUS_PILLS[upper];
            td.innerHTML = `<span class="nx-dot-pill ${cls}">${escapeHtml(label)}</span>`;
            td.style.whiteSpace = "nowrap";
            td.setAttribute("data-nx-tui", "1");
            return;
          }

          // 3) Name / Employee / Member / User / Team Lead cells -> Pastel 2-letter avatar + Title Case + separated ID
          if (
            /^(name|employee|member|user|team lead|lead)$/.test(h) &&
            raw.length >= 2 &&
            raw.length <= 60 &&
            !raw.includes("@")
          ) {
            const codeMatch = /\s+([A-Z]{2,6}-?\d{2,6})$/i.exec(raw);
            const empCode = codeMatch ? codeMatch[1].toUpperCase() : "";
            const nameOnly = codeMatch ? raw.slice(0, codeMatch.index).trim() : raw;
            if (/\d{4}/.test(nameOnly)) return;

            const display = toTitleName(nameOnly);
            const init = getInitials(nameOnly);
            const pal = PALETTES[hashStr(display) % PALETTES.length];
            td.innerHTML = `
              <div class="nx-cell-user" style="min-width:175px;">
                <span class="nx-avatar-tile" style="width:34px;height:34px;border-radius:10px;font-size:0.74rem;background:${pal[0]};color:${pal[1]};border-color:${pal[2]};">${escapeHtml(init)}</span>
                <div style="min-width:0;display:flex;flex-direction:column;gap:1px;">
                  <span class="text-truncate" style="font-size:0.85rem;font-weight:600;color:#0f172a;line-height:1.25;" title="${escapeHtml(display)}">${escapeHtml(display)}</span>
                  ${empCode ? `<span style="font-size:0.72rem;font-weight:600;color:#64748b;font-variant-numeric:tabular-nums;line-height:1.2;">${escapeHtml(empCode)}</span>` : ""}
                </div>
              </div>
            `;
            td.setAttribute("data-nx-tui", "1");
          }
        });
      });
    });
  }

  let rafPending = false;
  function scanAll() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      document.querySelectorAll("table.table-enterprise, table.table").forEach(enhanceTable);
    });
  }

  function init() {
    scanAll();
    const obs = new MutationObserver(scanAll);
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.NXTableUI = { scanAll };
})();
