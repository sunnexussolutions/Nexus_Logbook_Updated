/* ============================================================
   SUN Nexus — Custom Themed Time Picker
   Replaces native OS <input type="time"> popups across all
   portals while preserving exact input.id, input.value (HH:MM
   24h format), and input/change events.
   ============================================================ */
(() => {
  if (window.NXTimePicker) return;

  const STYLE_ID = "nx-timepicker-styles";
  let popover = null;
  let active = null; // { input, trigger, h, m, ap }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      input.nx-tp-native-hidden {
        position: fixed !important;
        left: -9999px !important;
        top: 0 !important;
        width: 1px !important;
        height: 1px !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }

      .nx-tp-trigger {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        min-height: 40px;
        padding: 8px 12px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 11px;
        font-family: var(--nx-font-body, 'Inter', -apple-system, BlinkMacSystemFont, sans-serif);
        font-size: 0.88rem;
        font-weight: 500;
        font-variant-numeric: tabular-nums;
        color: #0f172a;
        text-align: left;
        cursor: pointer;
        transition: border-color 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
      }

      .nx-tp-trigger.is-sm {
        min-height: 34px;
        padding: 5px 10px;
        border-radius: 9px;
        font-size: 0.82rem;
      }

      .nx-tp-trigger.is-placeholder {
        color: #94a3b8;
      }

      .nx-tp-trigger:hover {
        background: #ffffff;
        border-color: rgba(79, 70, 229, 0.45);
      }

      .nx-tp-trigger:focus,
      .nx-tp-trigger.is-open {
        background: #ffffff;
        border-color: #4f46e5;
        box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.14);
        outline: none;
      }

      .nx-tp-trigger i {
        color: #64748b;
        font-size: 0.92rem;
        flex-shrink: 0;
      }

      .nx-tp-trigger.is-open i {
        color: #4f46e5;
      }

      .nx-tp-popover {
        position: fixed;
        z-index: 25600;
        width: 248px;
        max-width: calc(100vw - 20px);
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 16px;
        box-shadow: 0 22px 48px -12px rgba(15, 23, 42, 0.24), 0 4px 12px rgba(15, 23, 42, 0.06);
        overflow: hidden;
        animation: nxTpIn 0.16s cubic-bezier(0.22, 1, 0.36, 1);
        font-family: var(--nx-font-body, 'Inter', -apple-system, BlinkMacSystemFont, sans-serif);
      }

      @keyframes nxTpIn {
        from { opacity: 0; transform: translateY(-6px) scale(0.98); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }

      .nx-tp-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 14px;
        border-bottom: 1px solid #f1f5f9;
        background: linear-gradient(180deg, #fafaff 0%, #ffffff 100%);
      }

      .nx-tp-preview {
        font-family: var(--nx-font-display, 'Outfit', 'Inter', sans-serif);
        font-size: 1.05rem;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        color: #0f172a;
        letter-spacing: -0.01em;
      }

      .nx-tp-now {
        border: 1px solid #e0e7ff;
        background: #eef2ff;
        color: #4f46e5;
        font-size: 0.72rem;
        font-weight: 700;
        padding: 4px 9px;
        border-radius: 999px;
        cursor: pointer;
        transition: background-color 0.14s ease;
      }

      .nx-tp-now:hover {
        background: #e0e7ff;
      }

      .nx-tp-cols {
        display: grid;
        grid-template-columns: 1fr 1fr 0.85fr;
        gap: 4px;
        padding: 8px;
      }

      .nx-tp-col-label {
        text-align: center;
        font-size: 0.65rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #94a3b8;
        padding: 0 0 6px;
      }

      .nx-tp-col {
        max-height: 196px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding: 0 2px;
        scrollbar-width: thin;
        scrollbar-color: #cbd5e1 transparent;
      }

      .nx-tp-col::-webkit-scrollbar { width: 4px; }
      .nx-tp-col::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 99px; }

      .nx-tp-opt {
        border: none;
        background: transparent;
        color: #334155;
        font-size: 0.86rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        padding: 7px 0;
        border-radius: 9px;
        cursor: pointer;
        transition: background-color 0.12s ease, color 0.12s ease;
      }

      .nx-tp-opt:hover {
        background: #f1f5f9;
        color: #0f172a;
      }

      .nx-tp-opt.is-active {
        background: #4f46e5;
        color: #ffffff;
        box-shadow: 0 6px 14px -6px rgba(79, 70, 229, 0.65);
      }

      .nx-tp-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 12px;
        border-top: 1px solid #f1f5f9;
        background: #f8fafc;
      }

      .nx-tp-clear {
        border: none;
        background: transparent;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 600;
        padding: 6px 10px;
        border-radius: 8px;
        cursor: pointer;
      }

      .nx-tp-clear:hover {
        background: #e2e8f0;
        color: #0f172a;
      }

      .nx-tp-done {
        border: none;
        background: #4f46e5;
        color: #ffffff;
        font-size: 0.78rem;
        font-weight: 700;
        padding: 7px 16px;
        border-radius: 9px;
        cursor: pointer;
        box-shadow: 0 6px 16px -6px rgba(79, 70, 229, 0.6);
        transition: background-color 0.14s ease;
      }

      .nx-tp-done:hover {
        background: #4338ca;
      }
    `;
    document.head.appendChild(style);
  }

  const pad = (n) => String(n).padStart(2, "0");

  function parse24(val) {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(val || "").trim());
    if (!m) {
      const now = new Date();
      const h24 = now.getHours();
      return { h: h24 % 12 || 12, m: now.getMinutes(), ap: h24 >= 12 ? "PM" : "AM" };
    }
    const h24 = Math.min(23, Math.max(0, parseInt(m[1], 10)));
    const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
    return { h: h24 % 12 || 12, m: min, ap: h24 >= 12 ? "PM" : "AM" };
  }

  function to24(h, m, ap) {
    let h24 = h % 12;
    if (ap === "PM") h24 += 12;
    return `${pad(h24)}:${pad(m)}`;
  }

  function formatDisplay(val) {
    if (!val || !/^\d{1,2}:\d{2}/.test(String(val).trim())) return "";
    const p = parse24(val);
    return `${pad(p.h)}:${pad(p.m)} ${p.ap}`;
  }

  function syncTrigger(input, trigger) {
    const txt = formatDisplay(input.value);
    trigger.classList.toggle("is-placeholder", !txt);
    trigger.classList.toggle("d-none", input.classList.contains("d-none"));
    trigger.disabled = !!input.disabled;
    const span = trigger.querySelector(".nx-tp-val");
    if (span) span.textContent = txt || "--:-- --";
  }

  function positionPopover() {
    if (!popover || !active) return;
    const rect = active.trigger.getBoundingClientRect();
    const popW = popover.offsetWidth || 248;
    const popH = popover.offsetHeight || 310;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = rect.left;
    if (left + popW > vw - 10) left = Math.max(10, vw - popW - 10);
    if (left < 10) left = 10;

    let top = rect.bottom + 6;
    if (top + popH > vh - 10) {
      top = Math.max(10, rect.top - popH - 6);
    }

    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  }

  function closePopover() {
    if (active) active.trigger.classList.remove("is-open");
    if (popover) {
      popover.remove();
      popover = null;
    }
    active = null;
  }

  function emitChange(input, value) {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function renderPopover() {
    if (!active) return;
    const preview = popover.querySelector(".nx-tp-preview");
    if (preview) preview.textContent = `${pad(active.h)}:${pad(active.m)} ${active.ap}`;

    popover.querySelectorAll("[data-h]").forEach(btn => {
      btn.classList.toggle("is-active", parseInt(btn.dataset.h, 10) === active.h);
    });
    popover.querySelectorAll("[data-m]").forEach(btn => {
      btn.classList.toggle("is-active", parseInt(btn.dataset.m, 10) === active.m);
    });
    popover.querySelectorAll("[data-ap]").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.ap === active.ap);
    });
  }

  function scrollActiveIntoView() {
    if (!popover) return;
    popover.querySelectorAll(".nx-tp-col .nx-tp-opt.is-active").forEach(btn => {
      btn.scrollIntoView({ block: "center" });
    });
  }

  function openPopover(input, trigger) {
    if (active && active.input === input) {
      closePopover();
      return;
    }
    closePopover();
    ensureStyles();

    const parsed = parse24(input.value);
    active = { input, trigger, h: parsed.h, m: parsed.m, ap: parsed.ap };
    trigger.classList.add("is-open");

    popover = document.createElement("div");
    popover.className = "nx-tp-popover";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", "Select time");

    const hours = Array.from({ length: 12 }, (_, i) => i + 1);
    const mins = Array.from({ length: 60 }, (_, i) => i);

    popover.innerHTML = `
      <div class="nx-tp-head">
        <span class="nx-tp-preview"></span>
        <button type="button" class="nx-tp-now">Now</button>
      </div>
      <div class="nx-tp-cols">
        <div>
          <div class="nx-tp-col-label">Hour</div>
          <div class="nx-tp-col">
            ${hours.map(h => `<button type="button" class="nx-tp-opt" data-h="${h}">${pad(h)}</button>`).join("")}
          </div>
        </div>
        <div>
          <div class="nx-tp-col-label">Min</div>
          <div class="nx-tp-col">
            ${mins.map(m => `<button type="button" class="nx-tp-opt" data-m="${m}">${pad(m)}</button>`).join("")}
          </div>
        </div>
        <div>
          <div class="nx-tp-col-label">Period</div>
          <div class="nx-tp-col">
            <button type="button" class="nx-tp-opt" data-ap="AM">AM</button>
            <button type="button" class="nx-tp-opt" data-ap="PM">PM</button>
          </div>
        </div>
      </div>
      <div class="nx-tp-foot">
        <button type="button" class="nx-tp-clear">Clear</button>
        <button type="button" class="nx-tp-done">Done</button>
      </div>
    `;

    popover.addEventListener("click", (e) => {
      e.stopPropagation();
      const hBtn = e.target.closest("[data-h]");
      const mBtn = e.target.closest("[data-m]");
      const apBtn = e.target.closest("[data-ap]");
      if (hBtn) { active.h = parseInt(hBtn.dataset.h, 10); renderPopover(); return; }
      if (mBtn) { active.m = parseInt(mBtn.dataset.m, 10); renderPopover(); return; }
      if (apBtn) { active.ap = apBtn.dataset.ap; renderPopover(); return; }

      if (e.target.closest(".nx-tp-now")) {
        const now = new Date();
        const h24 = now.getHours();
        active.h = h24 % 12 || 12;
        active.m = now.getMinutes();
        active.ap = h24 >= 12 ? "PM" : "AM";
        renderPopover();
        scrollActiveIntoView();
        return;
      }

      if (e.target.closest(".nx-tp-clear")) {
        emitChange(active.input, "");
        syncTrigger(active.input, active.trigger);
        closePopover();
        return;
      }

      if (e.target.closest(".nx-tp-done")) {
        emitChange(active.input, to24(active.h, active.m, active.ap));
        syncTrigger(active.input, active.trigger);
        closePopover();
      }
    });

    document.body.appendChild(popover);
    renderPopover();
    positionPopover();
    requestAnimationFrame(scrollActiveIntoView);
  }

  function enhance(input) {
    if (!input || input.getAttribute("data-nx-tp") === "true") return;
    ensureStyles();

    input.setAttribute("data-nx-tp", "true");
    const isSm = input.classList.contains("form-control-sm");

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = `nx-tp-trigger${isSm ? " is-sm" : ""}`;
    if (input.style.width) trigger.style.width = input.style.width;
    trigger.innerHTML = `<span class="nx-tp-val">--:-- --</span><i class="bi bi-clock"></i>`;

    input.classList.add("nx-tp-native-hidden");
    input.setAttribute("tabindex", "-1");
    input.insertAdjacentElement("afterend", trigger);

    syncTrigger(input, trigger);

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      openPopover(input, trigger);
    });

    input.addEventListener("change", () => syncTrigger(input, trigger));
    input.addEventListener("input", () => syncTrigger(input, trigger));

    // Mirror d-none / disabled changes (e.g. inline shift editing rows)
    const obs = new MutationObserver(() => syncTrigger(input, trigger));
    obs.observe(input, { attributes: true, attributeFilter: ["class", "disabled", "value"] });
  }

  function scanAll() {
    document.querySelectorAll('input[type="time"]').forEach(enhance);
  }

  document.addEventListener("click", (e) => {
    if (popover && !popover.contains(e.target) && !e.target.closest(".nx-tp-trigger")) {
      closePopover();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePopover();
  });
  window.addEventListener("resize", () => { if (popover) positionPopover(); });
  window.addEventListener("scroll", (e) => {
    if (popover && e.target && popover.contains(e.target)) return;
    if (popover) positionPopover();
  }, true);

  const domObs = new MutationObserver(() => scanAll());
  function init() {
    ensureStyles();
    scanAll();
    domObs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.NXTimePicker = { scanAll, close: closePopover };
})();
