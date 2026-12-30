const API_BASE = ["", "localhost", "127.0.0.1"].includes(window.location.hostname)
  ? "http://127.0.0.1:5000"
  : "https://nexus-logbook-updated.vercel.app";

const EYE_OPEN_SVG = `
  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"></path>
  <circle cx="12" cy="12" r="3"></circle>
`;

const EYE_OFF_SVG = `
  <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
  <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
  <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
  <line x1="2" y1="2" x2="22" y2="22"></line>
`;

const PAUSE_ICON_SVG = `
  <circle cx="12" cy="12" r="10"></circle>
  <line x1="10" y1="15" x2="10" y2="9"></line>
  <line x1="14" y1="15" x2="14" y2="9"></line>
`;

const PLAY_ICON_SVG = `
  <circle cx="12" cy="12" r="10"></circle>
  <polygon points="10 8 16 12 10 16 10 8"></polygon>
`;

function setError(message) {
  const errorBox = document.getElementById("error");
  const errorText = document.getElementById("errorText");
  if (!errorBox) return;

  if (!message) {
    errorBox.classList.remove("is-visible");
    if (errorText) errorText.innerText = "";
    else errorBox.innerText = "";
    return;
  }

  if (errorText) errorText.innerText = message;
  else errorBox.innerText = message;

  errorBox.classList.remove("is-visible");
  void errorBox.offsetWidth;
  errorBox.classList.add("is-visible");
}

function setSuccess(message) {
  const box = document.getElementById("successBanner");
  const text = document.getElementById("successText");
  if (!box) return;

  if (!message) {
    box.classList.remove("is-visible");
    if (text) text.textContent = "";
    return;
  }

  if (text) text.textContent = message;
  else box.textContent = message;

  box.classList.remove("is-visible");
  void box.offsetWidth;
  box.classList.add("is-visible");
}

function setLoading(isLoading) {
  const btn = document.getElementById("loginBtn");
  const btnText = document.getElementById("loginBtnText");
  if (!btn) return;

  btn.disabled = isLoading;
  btn.classList.toggle("is-loading", isLoading);
  if (btnText) btnText.innerText = isLoading ? "Signing in..." : "Sign in";
}

async function login(event) {
  if (event && typeof event.preventDefault === "function") {
    event.preventDefault();
  }

  const emailEl = document.getElementById("email");
  const passwordEl = document.getElementById("password");
  const email = (emailEl?.value || "").trim();
  const password = passwordEl?.value || "";

  setError("");
  setSuccess("");

  if (!email || !password) {
    setError("Please enter both your email address and password.");
    (!email ? emailEl : passwordEl)?.focus();
    return;
  }

  setLoading(true);

  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    let data = {};
    try {
      data = await res.json();
    } catch (_) {
      data = {};
    }

    if (!res.ok) {
      setError(data.message || `Sign in failed (HTTP ${res.status}).`);
      setLoading(false);
      return;
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("role", data.role);
    if (data.name) localStorage.setItem("name", data.name);

    const roleFallback =
      data.role === "ADMIN" ? "Admin" : data.role === "TEAM_LEAD" ? "Team Lead" : "Team Member";
    const displayName = (data.name || "").trim() || roleFallback;

    const btnText = document.getElementById("loginBtnText");
    if (btnText) btnText.innerText = "Signed in";
    setSuccess(`Welcome back, ${displayName}! Redirecting...`);

    const targetUrl =
      data.role === "ADMIN"
        ? "admin/dashboard.html"
        : data.role === "TEAM_LEAD"
          ? "lead/dashboard.html"
          : "member/dashboard.html";

    window.setTimeout(() => {
      window.location.href = targetUrl;
    }, 950);
  } catch (err) {
    setError("Cannot reach the server. Please make sure the backend is running and try again.");
    setLoading(false);
  }
}

function initModuleShowcase() {
  const showcase = document.getElementById("moduleShowcase");
  const cards = Array.from(document.querySelectorAll(".deck-card"));
  const dots = Array.from(document.querySelectorAll(".dot-btn"));
  const prevBtn = document.getElementById("prevCard");
  const nextBtn = document.getElementById("nextCard");
  const toggleBtn = document.getElementById("toggleCycleBtn");
  const cycleIcon = document.getElementById("cycleIcon");
  const cycleLabel = document.getElementById("cycleLabel");

  if (!showcase || cards.length === 0) return;

  const total = cards.length;
  let activeIndex = 0;
  let isPlaying = true;
  let isHovering = false;
  let timer = null;

  function render() {
    cards.forEach((card, idx) => {
      const pos = (idx - activeIndex + total) % total;
      card.setAttribute("data-pos", String(pos));
    });

    dots.forEach((dot, idx) => {
      const active = idx === activeIndex;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-selected", String(active));
    });

    if (cycleLabel) {
      cycleLabel.textContent = isPlaying ? "Pause cycle" : "Play cycle";
    }
    if (cycleIcon) {
      cycleIcon.innerHTML = isPlaying ? PAUSE_ICON_SVG : PLAY_ICON_SVG;
    }
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-label", isPlaying ? "Pause auto-play" : "Play auto-play");
    }
  }

  function goTo(index) {
    activeIndex = (index + total) % total;
    render();
  }

  function startTimer() {
    stopTimer();
    if (!isPlaying || isHovering) return;
    timer = window.setInterval(() => {
      goTo(activeIndex + 1);
    }, 12000);
  }

  function stopTimer() {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  cards.forEach((card, idx) => {
    card.addEventListener("click", () => {
      if (idx !== activeIndex) {
        goTo(idx);
        startTimer();
      }
    });
  });

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const idx = Number(dot.getAttribute("data-dot"));
      if (!Number.isNaN(idx)) {
        goTo(idx);
        startTimer();
      }
    });
  });

  prevBtn?.addEventListener("click", () => {
    goTo(activeIndex - 1);
    startTimer();
  });

  nextBtn?.addEventListener("click", () => {
    goTo(activeIndex + 1);
    startTimer();
  });

  toggleBtn?.addEventListener("click", () => {
    isPlaying = !isPlaying;
    render();
    startTimer();
  });

  showcase.addEventListener("mouseenter", () => {
    isHovering = true;
    stopTimer();
  });

  showcase.addEventListener("mouseleave", () => {
    isHovering = false;
    startTimer();
  });

  // Touch swipe support on mobile/tablet
  const deck = document.getElementById("cardDeck");
  if (deck) {
    let touchStartX = 0;
    let touchStartY = 0;

    deck.addEventListener("touchstart", (e) => {
      if (!e.touches || e.touches.length === 0) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    deck.addEventListener("touchend", (e) => {
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        goTo(dx < 0 ? activeIndex + 1 : activeIndex - 1);
        startTimer();
      }
    }, { passive: true });
  }

  render();
  startTimer();
}

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("loginForm");
  if (form) {
    form.addEventListener("submit", login);
  }

  const toggleBtn = document.getElementById("togglePassword");
  const passwordEl = document.getElementById("password");
  const eyeIcon = document.getElementById("eyeIcon");

  if (toggleBtn && passwordEl) {
    toggleBtn.addEventListener("click", () => {
      const showing = passwordEl.type === "text";
      passwordEl.type = showing ? "password" : "text";
      toggleBtn.setAttribute("aria-pressed", String(!showing));
      toggleBtn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
      if (eyeIcon) {
        eyeIcon.innerHTML = showing ? EYE_OPEN_SVG : EYE_OFF_SVG;
      }
      passwordEl.focus();
    });
  }

  const contactBtn = document.getElementById("contactAdminBtn");
  if (contactBtn) {
    contactBtn.addEventListener("click", () => {
      const msg = "Please reach out to your SUN Nexus administrator to request an account or reset your password.";
      if (window.AppDialog && typeof window.AppDialog.alert === "function") {
        window.AppDialog.alert({
          title: "Need Help Signing In?",
          label: "Workspace Access",
          message: msg,
          confirmText: "Got it"
        });
      } else {
        window.alert(msg);
      }
    });
  }

  initModuleShowcase();
});
