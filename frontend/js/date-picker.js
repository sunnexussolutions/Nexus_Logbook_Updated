/* ============================================================
   SUN Nexus — Custom Themed Date & Month Picker
   Replaces the native browser calendar popup across all portals
   while preserving exact input.value, input, and change events.
   ============================================================ */
(() => {
  if (window.NXDatePicker) return;

  const STYLE_ID = "nx-datepicker-styles";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  let activeInput = null;
  let popover = null;
  let viewYear = 2026;
  let viewMonth = 0;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .nx-dp-popover {
        position: fixed;
        z-index: 25000;
        width: min(292px, calc(100vw - 24px));
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 18px;
        box-shadow: 0 24px 60px -16px rgba(15, 23, 42, 0.28), 0 4px 12px rgba(79, 70, 229, 0.08);
        padding: 14px;
        font-family: var(--nx-font-body, 'Inter', -apple-system, BlinkMacSystemFont, sans-serif);
        color: #0f172a;
        user-select: none;
        animation: nxDpIn 0.16s cubic-bezier(0.16, 1, 0.3, 1);
      }

      @media (max-width: 480px) {
        .nx-dp-day {
          height: 38px;
          font-size: 0.88rem;
        }
        .nx-dp-month {
          height: 44px;
          font-size: 0.88rem;
        }
        .nx-dp-arrow {
          width: 34px;
          height: 34px;
        }
      }

      @keyframes nxDpIn {
        from { opacity: 0; transform: translateY(-6px) scale(0.98); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }

      .nx-dp-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
        padding: 0 2px;
      }

      .nx-dp-title {
        font-family: var(--nx-font-display, 'Outfit', sans-serif);
        font-size: 0.96rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #0f172a;
      }

      .nx-dp-nav {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .nx-dp-arrow {
        width: 30px;
        height: 30px;
        border: 1px solid #e2e8f0;
        background: #f8fafc;
        color: #475569;
        border-radius: 9px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 0.85rem;
        transition: all 0.14s ease;
      }

      .nx-dp-arrow:hover {
        background: #eef2ff;
        border-color: rgba(79, 70, 229, 0.35);
        color: #4f46e5;
      }

      .nx-dp-weekdays {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        text-align: center;
        margin-bottom: 6px;
      }

      .nx-dp-weekdays span {
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #94a3b8;
        padding: 4px 0;
      }

      .nx-dp-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 2px;
      }

      .nx-dp-day {
        height: 34px;
        border: none;
        background: transparent;
        border-radius: 10px;
        font-size: 0.82rem;
        font-weight: 500;
        color: #1e293b;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background-color 0.12s ease, color 0.12s ease, transform 0.1s ease;
      }

      .nx-dp-day:hover {
        background: #eef2ff;
        color: #4f46e5;
      }

      .nx-dp-day.is-outside {
        color: #cbd5e1;
      }

      .nx-dp-day.is-today {
        color: #4f46e5;
        font-weight: 700;
        box-shadow: inset 0 0 0 1.5px rgba(79, 70, 229, 0.45);
      }

      .nx-dp-day.is-selected {
        background: linear-gradient(135deg, #5b52f0 0%, #4f46e5 100%) !important;
        color: #ffffff !important;
        font-weight: 700;
        box-shadow: 0 6px 14px -5px rgba(79, 70, 229, 0.6);
      }

      .nx-dp-month-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
      }

      .nx-dp-month {
        height: 40px;
        border: 1px solid #f1f5f9;
        background: #f8fafc;
        border-radius: 11px;
        font-size: 0.84rem;
        font-weight: 600;
        color: #334155;
        cursor: pointer;
        transition: all 0.14s ease;
      }

      .nx-dp-month:hover {
        background: #eef2ff;
        border-color: rgba(79, 70, 229, 0.3);
        color: #4f46e5;
      }

      .nx-dp-month.is-today {
        color: #4f46e5;
        border-color: rgba(79, 70, 229, 0.4);
      }

      .nx-dp-month.is-selected {
        background: linear-gradient(135deg, #5b52f0 0%, #4f46e5 100%) !important;
        border-color: transparent !important;
        color: #ffffff !important;
        box-shadow: 0 6px 14px -5px rgba(79, 70, 229, 0.6);
      }

      .nx-dp-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px solid #f1f5f9;
      }

      .nx-dp-foot-btn {
        border: none;
        background: transparent;
        font-size: 0.8rem;
        font-weight: 600;
        padding: 5px 10px;
        border-radius: 8px;
        cursor: pointer;
        transition: background-color 0.12s ease;
      }

      .nx-dp-foot-btn--clear {
        color: #64748b;
      }
      .nx-dp-foot-btn--clear:hover {
        background: #f1f5f9;
        color: #0f172a;
      }

      .nx-dp-foot-btn--today {
        color: #4f46e5;
        background: #eef2ff;
      }
      .nx-dp-foot-btn--today:hover {
        background: #e0e7ff;
      }

      /* Prevent native OS popup trigger icon clash while keeping sleek look */
      input[data-nx-dp="true"] {
        cursor: pointer !important;
      }
      input[data-nx-dp="true"]::-webkit-calendar-picker-indicator {
        cursor: pointer !important;
        pointer-events: auto;
      }
    `;
    document.head.appendChild(style);
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function parseValue(input) {
    const val = (input.value || "").trim();
    const today = new Date();
    if (!val) return { selected: null, y: today.getFullYear(), m: today.getMonth() };

    if (input.type === "month") {
      const m = /^(\d{4})-(\d{2})$/.exec(val);
      if (m) {
        const y = Number(m[1]), mo = Number(m[2]) - 1;
        return { selected: { y, m: mo }, y, m: mo };
      }
    } else {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val);
      if (m) {
        const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
        return { selected: { y, m: mo, d }, y, m: mo };
      }
    }
    return { selected: null, y: today.getFullYear(), m: today.getMonth() };
  }

  function emitChange(input, value) {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function close() {
    if (popover) {
      popover.remove();
      popover = null;
    }
    activeInput = null;
  }

  function positionPopover() {
    if (!popover || !activeInput) return;
    const rect = activeInput.getBoundingClientRect();
    const pw = popover.offsetWidth || 288;
    const ph = popover.offsetHeight || 320;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = rect.left;
    let top = rect.bottom + 8;

    if (left + pw > vw - 12) left = Math.max(12, vw - pw - 12);
    if (left < 12) left = 12;

    if (top + ph > vh - 12 && rect.top - ph - 8 > 12) {
      top = rect.top - ph - 8;
    } else if (top + ph > vh - 12) {
      top = Math.max(12, vh - ph - 12);
    }

    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  }

  function render() {
    if (!popover || !activeInput) return;
    const today = new Date();
    const ty = today.getFullYear(), tm = today.getMonth(), td = today.getDate();
    const { selected } = parseValue(activeInput);
    const isMonth = activeInput.type === "month";

    if (isMonth) {
      popover.innerHTML = `
        <div class="nx-dp-head">
          <span class="nx-dp-title">${viewYear}</span>
          <div class="nx-dp-nav">
            <button type="button" class="nx-dp-arrow" data-action="prev-y" aria-label="Previous year">&#8249;</button>
            <button type="button" class="nx-dp-arrow" data-action="next-y" aria-label="Next year">&#8250;</button>
          </div>
        </div>
        <div class="nx-dp-month-grid">
          ${MONTHS_SHORT.map((label, idx) => {
            const isSel = selected && selected.y === viewYear && selected.m === idx;
            const isCur = ty === viewYear && tm === idx;
            return `<button type="button" class="nx-dp-month ${isSel ? "is-selected" : ""} ${isCur && !isSel ? "is-today" : ""}" data-month="${idx}">${label}</button>`;
          }).join("")}
        </div>
        <div class="nx-dp-foot">
          <button type="button" class="nx-dp-foot-btn nx-dp-foot-btn--clear" data-action="clear">Clear</button>
          <button type="button" class="nx-dp-foot-btn nx-dp-foot-btn--today" data-action="today">This month</button>
        </div>
      `;
    } else {
      const firstDay = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const daysInPrev = new Date(viewYear, viewMonth, 0).getDate();

      let cells = "";
      for (let i = firstDay - 1; i >= 0; i--) {
        const d = daysInPrev - i;
        const pm = viewMonth === 0 ? 11 : viewMonth - 1;
        const py = viewMonth === 0 ? viewYear - 1 : viewYear;
        cells += `<button type="button" class="nx-dp-day is-outside" data-date="${py}-${pad(pm + 1)}-${pad(d)}">${d}</button>`;
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const isSel = selected && selected.y === viewYear && selected.m === viewMonth && selected.d === d;
        const isToday = ty === viewYear && tm === viewMonth && td === d;
        cells += `<button type="button" class="nx-dp-day ${isSel ? "is-selected" : ""} ${isToday && !isSel ? "is-today" : ""}" data-date="${viewYear}-${pad(viewMonth + 1)}-${pad(d)}">${d}</button>`;
      }
      const totalShown = firstDay + daysInMonth;
      const trailing = totalShown % 7 === 0 ? 0 : 7 - (totalShown % 7);
      for (let d = 1; d <= trailing; d++) {
        const nm = viewMonth === 11 ? 0 : viewMonth + 1;
        const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
        cells += `<button type="button" class="nx-dp-day is-outside" data-date="${ny}-${pad(nm + 1)}-${pad(d)}">${d}</button>`;
      }

      popover.innerHTML = `
        <div class="nx-dp-head">
          <span class="nx-dp-title">${MONTHS[viewMonth]} ${viewYear}</span>
          <div class="nx-dp-nav">
            <button type="button" class="nx-dp-arrow" data-action="prev-m" aria-label="Previous month">&#8249;</button>
            <button type="button" class="nx-dp-arrow" data-action="next-m" aria-label="Next month">&#8250;</button>
          </div>
        </div>
        <div class="nx-dp-weekdays">${WEEKDAYS.map(w => `<span>${w}</span>`).join("")}</div>
        <div class="nx-dp-grid">${cells}</div>
        <div class="nx-dp-foot">
          <button type="button" class="nx-dp-foot-btn nx-dp-foot-btn--clear" data-action="clear">Clear</button>
          <button type="button" class="nx-dp-foot-btn nx-dp-foot-btn--today" data-action="today">Today</button>
        </div>
      `;
    }

    positionPopover();
  }

  function openFor(input) {
    ensureStyles();
    if (activeInput === input && popover) return;
    close();

    activeInput = input;
    const parsed = parseValue(input);
    viewYear = parsed.y;
    viewMonth = parsed.m;

    popover = document.createElement("div");
    popover.className = "nx-dp-popover";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", input.type === "month" ? "Choose month" : "Choose date");

    popover.addEventListener("mousedown", (e) => e.stopPropagation());
    popover.addEventListener("click", (e) => {
      e.stopPropagation();
      const target = e.target.closest("button");
      if (!target) return;

      const action = target.getAttribute("data-action");
      if (action === "prev-m") {
        if (viewMonth === 0) { viewMonth = 11; viewYear--; } else { viewMonth--; }
        render(); return;
      }
      if (action === "next-m") {
        if (viewMonth === 11) { viewMonth = 0; viewYear++; } else { viewMonth++; }
        render(); return;
      }
      if (action === "prev-y") { viewYear--; render(); return; }
      if (action === "next-y") { viewYear++; render(); return; }
      if (action === "clear") {
        emitChange(activeInput, "");
        close(); return;
      }
      if (action === "today") {
        const now = new Date();
        const val = activeInput.type === "month"
          ? `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
          : `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        emitChange(activeInput, val);
        close(); return;
      }

      const dVal = target.getAttribute("data-date");
      if (dVal) {
        emitChange(activeInput, dVal);
        close(); return;
      }

      const mVal = target.getAttribute("data-month");
      if (mVal !== null) {
        emitChange(activeInput, `${viewYear}-${pad(Number(mVal) + 1)}`);
        close(); return;
      }
    });

    document.body.appendChild(popover);
    render();
  }

  function enhanceInput(input) {
    if (!input || input.getAttribute("data-nx-dp") === "true") return;
    input.setAttribute("data-nx-dp", "true");

    const intercept = (e) => {
      e.preventDefault();
      openFor(input);
    };

    input.addEventListener("click", intercept);
    input.addEventListener("mousedown", (e) => {
      // Prevent native picker dialog on click
      if (e.button === 0) {
        e.preventDefault();
        openFor(input);
      }
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        openFor(input);
      } else if (e.key === "Escape") {
        close();
      }
    });
  }

  function scanAll() {
    document.querySelectorAll('input[type="date"], input[type="month"]').forEach(enhanceInput);
  }

  document.addEventListener("mousedown", (e) => {
    if (!popover) return;
    if (popover.contains(e.target) || e.target === activeInput) return;
    close();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && popover) close();
  });

  window.addEventListener("resize", () => { if (popover) positionPopover(); });
  window.addEventListener("scroll", () => { if (popover) positionPopover(); }, true);

  document.addEventListener("DOMContentLoaded", () => {
    ensureStyles();
    scanAll();
    const obs = new MutationObserver(scanAll);
    obs.observe(document.body, { childList: true, subtree: true });
  });

  window.NXDatePicker = { open: openFor, close, scanAll };
})();
