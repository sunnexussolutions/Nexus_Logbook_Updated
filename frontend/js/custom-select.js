/* ============================================================
   SUN Nexus — Custom Themed Select Dropdowns
   Replaces native OS <select> menus across all portals while
   preserving exact select.id, select.value, options, and change events.
   ============================================================ */
(() => {
  if (window.NXSelect) return;

  const STYLE_ID = "nx-select-styles";
  let openState = null; // { select, trigger, menu, observer }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      select.nx-native-select-hidden {
        position: fixed !important;
        left: -9999px !important;
        top: 0 !important;
        width: 1px !important;
        height: 1px !important;
        padding: 0 !important;
        margin: -1px !important;
        overflow: hidden !important;
        clip: rect(0, 0, 0, 0) !important;
        white-space: nowrap !important;
        border: 0 !important;
        pointer-events: none !important;
      }

      .nx-select-trigger {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        min-height: 40px;
        padding: 8px 12px 8px 13px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 11px;
        font-family: var(--nx-font-body, 'Inter', -apple-system, BlinkMacSystemFont, sans-serif);
        font-size: 0.88rem;
        font-weight: 500;
        color: #0f172a;
        text-align: left;
        cursor: pointer;
        transition: border-color 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
      }

      .nx-select-trigger.is-sm {
        min-height: 36px;
        padding: 6px 10px 6px 12px;
        border-radius: 10px;
        font-size: 0.84rem;
      }

      .nx-select-trigger:hover {
        background: #ffffff;
        border-color: rgba(79, 70, 229, 0.45);
      }

      .nx-select-trigger:focus,
      .nx-select-trigger.is-open {
        background: #ffffff;
        border-color: #4f46e5;
        box-shadow: 0 0 0 3.5px rgba(79, 70, 229, 0.14);
        outline: none;
      }

      .nx-select-trigger:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      .nx-select-label {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .nx-select-label.is-placeholder {
        color: #64748b;
      }

      .nx-select-chevron {
        width: 16px;
        height: 16px;
        flex-shrink: 0;
        color: #64748b;
        transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s ease;
      }

      .nx-select-trigger.is-open .nx-select-chevron {
        transform: rotate(180deg);
        color: #4f46e5;
      }

      .nx-select-menu {
        position: fixed;
        z-index: 25500;
        min-width: 180px;
        max-height: 280px;
        overflow-y: auto;
        padding: 6px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 16px;
        box-shadow: 0 22px 54px -16px rgba(15, 23, 42, 0.28), 0 4px 12px rgba(79, 70, 229, 0.08);
        font-family: var(--nx-font-body, 'Inter', -apple-system, BlinkMacSystemFont, sans-serif);
        animation: nxSelIn 0.15s cubic-bezier(0.16, 1, 0.3, 1);
      }

      @keyframes nxSelIn {
        from { opacity: 0; transform: translateY(-5px) scale(0.98); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }

      .nx-select-menu::-webkit-scrollbar {
        width: 5px;
      }
      .nx-select-menu::-webkit-scrollbar-thumb {
        background: #cbd5e1;
        border-radius: 99px;
      }

      .nx-select-option {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        padding: 8.5px 11px;
        border: none;
        background: transparent;
        border-radius: 10px;
        font-size: 0.85rem;
        font-weight: 500;
        color: #1e293b;
        text-align: left;
        cursor: pointer;
        transition: background-color 0.12s ease, color 0.12s ease;
      }

      .nx-select-option:hover,
      .nx-select-option.is-focused {
        background: #eef2ff;
        color: #3730a3;
      }

      .nx-select-option.is-selected {
        background: #eef2ff;
        color: #4f46e5;
        font-weight: 600;
      }

      .nx-select-option:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      .nx-select-check {
        width: 15px;
        height: 15px;
        flex-shrink: 0;
        color: #4f46e5;
        opacity: 0;
      }

      .nx-select-option.is-selected .nx-select-check {
        opacity: 1;
      }

      .nx-select-empty {
        padding: 14px 12px;
        text-align: center;
        font-size: 0.8rem;
        color: #94a3b8;
      }
    `;
    document.head.appendChild(style);
  }

  const CHEVRON_SVG = `<svg class="nx-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
  const CHECK_SVG = `<svg class="nx-select-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

  function syncTrigger(select, trigger) {
    const selectedOpt = select.options[select.selectedIndex] || select.options[0];
    const labelEl = trigger.querySelector(".nx-select-label");
    if (!labelEl) return;

    const text = selectedOpt ? selectedOpt.textContent.trim() : "Select...";
    labelEl.textContent = text;
    labelEl.classList.toggle("is-placeholder", !selectedOpt || selectedOpt.value === "");
    trigger.disabled = select.disabled;
  }

  function closeMenu() {
    if (!openState) return;
    openState.menu.remove();
    openState.trigger.classList.remove("is-open");
    openState.trigger.setAttribute("aria-expanded", "false");
    openState = null;
  }

  function positionMenu(trigger, menu) {
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.max(rect.width, 180);
    menu.style.width = `${Math.min(width, vw - 24)}px`;

    const mh = menu.offsetHeight || 220;
    let left = rect.left;
    let top = rect.bottom + 6;

    if (left + width > vw - 12) left = Math.max(12, vw - width - 12);
    if (left < 12) left = 12;

    if (top + mh > vh - 12 && rect.top - mh - 6 > 12) {
      top = rect.top - mh - 6;
    } else if (top + mh > vh - 12) {
      top = Math.max(12, vh - mh - 12);
    }

    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }

  function openMenu(select, trigger) {
    if (select.disabled) return;
    if (openState && openState.select === select) {
      closeMenu();
      return;
    }
    closeMenu();

    const menu = document.createElement("div");
    menu.className = "nx-select-menu";
    menu.setAttribute("role", "listbox");

    const opts = Array.from(select.options);
    if (opts.length === 0) {
      menu.innerHTML = `<div class="nx-select-empty">No options available</div>`;
    } else {
      opts.forEach((opt, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nx-select-option";
        btn.setAttribute("role", "option");
        btn.disabled = opt.disabled;
        const isSel = idx === select.selectedIndex;
        btn.classList.toggle("is-selected", isSel);
        btn.setAttribute("aria-selected", String(isSel));
        btn.innerHTML = `<span>${escapeHtml(opt.textContent.trim())}</span>${CHECK_SVG}`;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (opt.disabled) return;
          select.selectedIndex = idx;
          select.dispatchEvent(new Event("input", { bubbles: true }));
          select.dispatchEvent(new Event("change", { bubbles: true }));
          syncTrigger(select, trigger);
          closeMenu();
          trigger.focus();
        });
        menu.appendChild(btn);
      });
    }

    menu.addEventListener("mousedown", (e) => e.stopPropagation());
    document.body.appendChild(menu);
    trigger.classList.add("is-open");
    trigger.setAttribute("aria-expanded", "true");
    openState = { select, trigger, menu };
    positionMenu(trigger, menu);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function enhanceSelect(select) {
    if (!select || select.getAttribute("data-nx-select") === "true") return;
    if (select.multiple || select.size > 1) return;

    select.setAttribute("data-nx-select", "true");
    const isSm = select.classList.contains("form-select-sm");

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = `nx-select-trigger${isSm ? " is-sm" : ""}`;
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");

    // Preserve explicit inline width/min-width on the trigger if set
    if (select.style.width) trigger.style.width = select.style.width;
    if (select.style.minWidth) trigger.style.minWidth = select.style.minWidth;

    trigger.innerHTML = `<span class="nx-select-label"></span>${CHEVRON_SVG}`;

    select.classList.add("nx-native-select-hidden");
    select.setAttribute("tabindex", "-1");
    select.insertAdjacentElement("afterend", trigger);

    syncTrigger(select, trigger);

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      openMenu(select, trigger);
    });

    trigger.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu(select, trigger);
      } else if (e.key === "Escape") {
        closeMenu();
      }
    });

    select.addEventListener("change", () => syncTrigger(select, trigger));

    // Keep synced when JS dynamically replaces options or value/disabled state
    const optObserver = new MutationObserver(() => syncTrigger(select, trigger));
    optObserver.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
  }

  function scanAll() {
    document.querySelectorAll("select").forEach(enhanceSelect);
  }

  document.addEventListener("mousedown", (e) => {
    if (!openState) return;
    if (openState.menu.contains(e.target) || openState.trigger.contains(e.target)) return;
    closeMenu();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openState) {
      const t = openState.trigger;
      closeMenu();
      t?.focus();
    }
  });

  window.addEventListener("resize", () => { if (openState) positionMenu(openState.trigger, openState.menu); });
  window.addEventListener("scroll", (e) => {
    if (!openState) return;
    if (openState.menu.contains(e.target)) return;
    positionMenu(openState.trigger, openState.menu);
  }, true);

  document.addEventListener("DOMContentLoaded", () => {
    ensureStyles();
    scanAll();
    const bodyObserver = new MutationObserver(scanAll);
    bodyObserver.observe(document.body, { childList: true, subtree: true });
  });

  window.NXSelect = { scanAll, close: closeMenu };
})();
