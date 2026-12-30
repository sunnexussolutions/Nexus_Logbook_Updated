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

  // Re-trigger subtle shake animation on repeated errors
  errorBox.classList.remove("is-visible");
  void errorBox.offsetWidth;
  errorBox.classList.add("is-visible");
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

    // Save token & role
    localStorage.setItem("token", data.token);
    localStorage.setItem("role", data.role);

    // Redirect based on role
    if (data.role === "ADMIN") {
      window.location.href = "admin/dashboard.html";
    } else if (data.role === "TEAM_LEAD") {
      window.location.href = "lead/dashboard.html";
    } else {
      window.location.href = "member/dashboard.html";
    }
  } catch (err) {
    setError("Cannot reach the server. Please make sure the backend is running and try again.");
    setLoading(false);
  }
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
});
