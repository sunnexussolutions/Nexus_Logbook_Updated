const API_BASE = ["", "localhost", "127.0.0.1"].includes(window.location.hostname)
  ? "http://127.0.0.1:5000"
  : "https://nexus-logbook-updated.vercel.app";
const token = localStorage.getItem("token");

if (!token) {
  AppDialog.alert({
    title: "Session Expired",
    message: "Unauthorized"
  }).finally(() => {
    window.location.href = "../index.html";
  });
  throw new Error("Missing auth token");
}

const tableBody = document.getElementById("employeesTable");
let shiftsCache = [];
let allEmployees = [];
let pauseTargetId = null;

function isAuthError(res) {
  return res.status === 401 || res.status === 403;
}

let authRedirecting = false;

function redirectToLogin(message) {
  if (authRedirecting) return;
  authRedirecting = true;
  localStorage.removeItem("token");
  localStorage.removeItem("role");
  AppDialog.alert({
    title: "Access Denied",
    message: message || "Your session is invalid or you do not have admin access."
  }).finally(() => {
    window.location.href = "../index.html";
  });
}

function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}


/* ================= LOAD SHIFTS ================= */
async function loadShifts() {
  try {
    const res = await fetch(`${API_BASE}/api/admin/shifts`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (isAuthError(res)) {
      redirectToLogin("You do not have permission to view this page. Please log in as an admin.");
      return;
    }

    const data = await res.json();
    shiftsCache = Array.isArray(data) ? data : [];
  } catch (err) {
    console.error("loadShifts error:", err);
    shiftsCache = [];
  }
}

/* ================= LOAD EMPLOYEES ================= */
async function loadEmployees() {
  try {
    const res = await fetch(`${API_BASE}/api/admin/team-members`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (isAuthError(res)) {
      redirectToLogin("You do not have permission to view this page. Please log in as an admin.");
      return;
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Failed to load employees");
    }

    const data = await res.json();
    allEmployees = Array.isArray(data) ? data : [];
    filterEmployees();

  } catch (err) {
    console.error(err);
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" class="text-danger text-center">${escapeHtml(err.message)}</td>
      </tr>`;
  }
}

/* ================= FILTER EMPLOYEES ================= */
function filterEmployees() {
  const searchText = (document.getElementById("searchInput")?.value || "").toLowerCase().trim();
  const roleFilter = document.getElementById("roleFilter")?.value || "";
  const statusFilter = document.getElementById("statusFilter")?.value || "";

  let filtered = Array.isArray(allEmployees) ? allEmployees : [];

  if (searchText) {
    filtered = filtered.filter(u =>
      u.name.toLowerCase().includes(searchText) ||
      (u.user_id && u.user_id.toLowerCase().includes(searchText))
    );
  }

  if (roleFilter) {
    filtered = filtered.filter(u => u.role === roleFilter);
  }

  if (statusFilter === "assigned") {
    filtered = filtered.filter(u => u.is_assigned);
  } else if (statusFilter === "free") {
    filtered = filtered.filter(u => !u.is_assigned);
  } else if (statusFilter === "paused") {
    filtered = filtered.filter(u => u.status === "PAUSED");
  }

  renderEmployees(filtered);
}

/* ================= RENDER EMPLOYEES ================= */
function renderEmployees(users) {
  tableBody.innerHTML = "";

  if (!Array.isArray(users)) users = [];

  if (users.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center text-muted py-5">
          <i class="bi bi-people fs-4 d-block mb-2 opacity-50"></i>
          No employees found
        </td>
      </tr>`;
    return;
  }

  const AVATAR_PALETTES = [
    { bg: "#eef2ff", fg: "#4338ca", bd: "#c7d2fe" },
    { bg: "#ecfdf5", fg: "#047857", bd: "#a7f3d0" },
    { bg: "#f0f9ff", fg: "#0369a1", bd: "#bae6fd" },
    { bg: "#f5f3ff", fg: "#6d28d9", bd: "#ddd6fe" },
    { bg: "#fffbeb", fg: "#b45309", bd: "#fde68a" },
    { bg: "#fef2f2", fg: "#be123c", bd: "#fecdd3" }
  ];

  function getInitials(name) {
    const parts = String(name || "?").replace(/\./g, " ").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatDisplayName(name) {
    return String(name || "")
      .replace(/\.([a-zA-Z])/g, ". $1")
      .trim()
      .split(/\s+/)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  users.forEach((user, idx) => {
    const tr = document.createElement("tr");
    const displayName = formatDisplayName(user.name);
    const safeName = escapeHtml(displayName);
    const safeEmail = escapeHtml(user.email || "");
    const initials = getInitials(user.name);
    const pal = AVATAR_PALETTES[(user.id || idx) % AVATAR_PALETTES.length];
    const isLead = user.role === "TEAM_LEAD";
    const isPaused = user.status === "PAUSED";
    const escapedJsName = String(user.name || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");

    tr.innerHTML = `
      <td style="white-space:nowrap;">
        <span style="display:inline-block;padding:3px 8px;border-radius:7px;background:#f8fafc;border:1px solid #e2e8f0;color:#475569;font-size:0.74rem;font-weight:700;font-variant-numeric:tabular-nums;">
          ${escapeHtml(user.user_id)}
        </span>
      </td>
      <td>
        <div style="display:flex;align-items:center;gap:11px;min-width:210px;max-width:280px;">
          <span style="width:36px;height:36px;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;font-size:0.78rem;font-weight:700;letter-spacing:0.02em;background:${pal.bg};color:${pal.fg};border:1px solid ${pal.bd};">
            ${escapeHtml(initials)}
          </span>
          <div style="min-width:0;display:flex;flex-direction:column;gap:2px;">
            <div class="text-truncate" style="font-size:0.87rem;font-weight:600;color:#0f172a;line-height:1.25;letter-spacing:-0.01em;" title="${safeName}">${safeName}</div>
            <div class="text-truncate" style="font-size:0.74rem;color:#64748b;line-height:1.25;" title="${safeEmail}">${safeEmail}</div>
          </div>
        </div>
      </td>
      <td style="white-space:nowrap;">
        <span class="badge-sys" style="background:${isLead ? "#eef2ff" : "#f1f5f9"};color:${isLead ? "#4338ca" : "#475569"};">
          ${isLead ? "Team Lead" : "Member"}
        </span>
      </td>
      <td style="white-space:nowrap;">
        <span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:0.74rem;font-weight:600;line-height:1.15;background:${user.is_assigned ? "#fffbeb" : "#ecfdf5"};color:${user.is_assigned ? "#b45309" : "#047857"};border:1px solid ${user.is_assigned ? "#fde68a" : "#a7f3d0"};">
          <span style="width:6px;height:6px;border-radius:50%;flex-shrink:0;background:${user.is_assigned ? "#f59e0b" : "#10b981"};"></span>
          <span>${user.is_assigned ? "Assigned" : "Free"}</span>
        </span>
      </td>
      <td style="white-space:nowrap;">
        <span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:0.74rem;font-weight:600;line-height:1.15;background:${isPaused ? "#fef2f2" : "#ecfdf5"};color:${isPaused ? "#dc2626" : "#047857"};border:1px solid ${isPaused ? "#fecaca" : "#a7f3d0"};">
          <span style="width:6px;height:6px;border-radius:50%;flex-shrink:0;background:${isPaused ? "#ef4444" : "#10b981"};"></span>
          <span>${isPaused ? "Paused" : "Active"}</span>
        </span>
      </td>
      <td style="min-width:155px;max-width:190px;">
        ${renderShiftDropdown(user)}
      </td>
      <td style="white-space:nowrap;">
        <div class="d-inline-flex align-items-center gap-1">
          <button
            type="button"
            class="nx-btn nx-btn-outline nx-btn-sm"
            style="padding:5px 9px;font-size:0.76rem;color:#4f46e5;border-color:#e0e7ff;background:#f5f3ff;"
            title="Message ${safeName}"
            onclick="openMessageModal(${user.id}, '${escapedJsName}')">
            <i class="bi bi-chat-dots"></i><span class="d-none d-xl-inline ms-1">Msg</span>
          </button>
          <button
            type="button"
            class="nx-btn nx-btn-outline nx-btn-sm"
            style="padding:5px 9px;font-size:0.76rem;color:${isPaused ? "#059669" : "#b45309"};border-color:${isPaused ? "#a7f3d0" : "#fde68a"};background:${isPaused ? "#ecfdf5" : "#fffbeb"};"
            title="${isPaused ? "Unpause" : "Pause"} ${safeName}"
            onclick="toggleMemberStatus(${user.id}, '${user.status || "ACTIVE"}')">
            <i class="bi ${isPaused ? "bi-play-circle" : "bi-pause-circle"}"></i><span class="d-none d-xl-inline ms-1">${isPaused ? "Unpause" : "Pause"}</span>
          </button>
          <button
            type="button"
            class="nx-btn nx-btn-outline nx-btn-sm"
            style="padding:5px 9px;font-size:0.76rem;color:#dc2626;border-color:#fecaca;background:#fef2f2;${user.is_assigned ? "opacity:0.45;" : ""}"
            title="${user.is_assigned ? "Unassign before deleting" : "Delete " + safeName}"
            ${user.is_assigned ? "disabled" : ""}
            onclick="deleteUser(${user.id}, '${user.role}')">
            <i class="bi bi-trash3"></i>
          </button>
        </div>
      </td>
    `;

    tableBody.appendChild(tr);
  });
}

/* ================= SHIFT DROPDOWN ================= */
function renderShiftDropdown(user) {
  if (shiftsCache.length === 0) {
    return `<span class="text-muted">Shifts disabled</span>`;
  }

  let options = `<option value="">No Shift</option>`;

  shiftsCache.forEach(s => {
    options += `
      <option value="${s.id}" ${s.id === user.shift_id ? "selected" : ""}>
        ${s.name} (${s.check_in_time} - ${s.check_out_time})
      </option>`;
  });

  return `
    <select class="form-select form-select-sm"
      onchange="assignShift(${user.id}, this.value)">
      ${options}
    </select>`;
}


/* ================= ASSIGN SHIFT ================= */
async function assignShift(userId, shiftId) {
  if (!shiftId) return;

  const res = await fetch(`${API_BASE}/api/admin/assign-shift`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ user_id: userId, shift_id: shiftId })
  });

  const data = await res.json();

  if (!res.ok) {
    alert(data.message || "Shift assignment failed");
    return;
  }

  alert("Shift assigned successfully");
}

/* ================= DELETE USER ================= */
async function deleteUser(userId, role) {
  const roleLabel = role === "MEMBER" ? "member" : "team lead";
  const adminPassword = await AppDialog.prompt({
    title: `Delete ${role === "MEMBER" ? "Member" : "Team Lead"}`,
    message: `Enter admin password to delete this ${roleLabel}:`,
    placeholder: "Enter admin password",
    inputType: "password",
    confirmText: "Delete",
    intent: "danger"
  });
  if (adminPassword === null) return;

  if (!adminPassword.trim()) {
    await AppDialog.alert({
      title: "Password Required",
      message: "Admin password is required",
      intent: "danger"
    });
    return;
  }

  let url =
    role === "MEMBER"
      ? `${API_BASE}/api/admin/team-member/${userId}`
      : `${API_BASE}/api/admin/team-lead/${userId}`;

  const res = await fetch(url, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ admin_password: adminPassword })
  });

  const data = await res.json();

  if (!res.ok) {
    alert(data.message);
    return;
  }

  alert(data.message);
  loadEmployees();
}

/* ================= LOGOUT ================= */
function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("role");
  window.location.href = "../index.html";
}

/* ================= EXPORT EMPLOYEES EXCEL ================= */
async function exportEmployeesExcel() {
  try {
    const status = document.getElementById("statusFilter")?.value || "";
    const role = document.getElementById("roleFilter")?.value || "";
    const search = document.getElementById("searchInput")?.value?.trim() || "";
    let exportUrl = `${API_BASE}/api/admin/team-members/export/excel?status=${status}&role=${role}&search=${encodeURIComponent(search)}`;
    const res = await fetch(exportUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      alert("Export failed");
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "employees_report.xlsx";
    a.click();
    URL.revokeObjectURL(url);

  } catch (err) {
    console.error("Export error:", err);
    alert("Failed to export employees");
  }
}

/* ================= SEND PERSONAL MESSAGE ================= */
let messageModal;

function openMessageModal(userId, userName) {
  document.getElementById("messageUserId").value = userId;
  document.getElementById("messageModalLabel").innerText = `Message to ${userName}`;
  document.getElementById("messageText").value = "";

  if (!messageModal) {
    messageModal = new bootstrap.Modal(document.getElementById("messageModal"));
  }
  messageModal.show();
}

document.getElementById("sendMessageForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const userId = document.getElementById("messageUserId").value;
  const message = document.getElementById("messageText").value;
  const btn = e.target.querySelector("button[type='submit']");
  const originalText = btn.innerHTML;

  btn.innerHTML = `<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Sending...`;
  btn.disabled = true;

  try {
    const res = await fetch(`${API_BASE}/api/admin/send-message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ userId, message })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to send message");

    alert("Message sent successfully!");
    messageModal.hide();
  } catch (err) {
    console.error("Send message error:", err);
    alert(err.message);
  } finally {
    btn.innerHTML = originalText;
    btn.disabled = false;
  }
});

/* ================= TOGGLE MEMBER STATUS ================= */
async function toggleMemberStatus(userId, currentStatus) {
  if (currentStatus === "PAUSED") {
    // Unpause directly
    const confirmMsg = "Are you sure you want to UNPAUSE this member?";
    const confirmed = await AppDialog.confirm({
      title: "Unpause Member",
      message: confirmMsg,
      confirmText: "Unpause"
    });
    if (!confirmed) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/team-member/${userId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: "ACTIVE" })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update status");
      alert(data.message);
      loadEmployees();
    } catch (err) {
      console.error("Toggle status error:", err);
      alert(err.message);
    }
  } else {
    // Pause: open modal to select dates
    pauseTargetId = userId;
    // Reset modal fields
    document.getElementById("pauseStart").value = "";
    document.getElementById("pauseEnd").value = "";
    const pauseModal = new bootstrap.Modal(document.getElementById("pauseModal"));
    pauseModal.show();
  }
}

// Handle pause form submission
document.getElementById("pauseForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const start = document.getElementById("pauseStart").value;
  const end = document.getElementById("pauseEnd").value;
  if (!pauseTargetId || !start || !end) {
    alert("Please select dates and a member to pause.");
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/admin/team-member/${pauseTargetId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ status: "PAUSED", start_date: start, end_date: end })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to pause member");
    alert(data.message);
    // Hide modal
    const modalElement = document.getElementById("pauseModal");
    const modalInstance = bootstrap.Modal.getInstance(modalElement);
    modalInstance.hide();
    loadEmployees();
  } catch (err) {
    console.error("Pause error:", err);
    alert(err.message);
  }
});


/* ================= GEO-FENCE TOGGLE SYNC ================= */
const geoToggle = document.getElementById("geoToggle");

async function loadGeoSetting() {
  if (!geoToggle) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/geo-setting`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return;
    const data = await res.json();
    geoToggle.checked = !!data.geo_enabled;
  } catch (err) {
    console.error("Load geo failed:", err);
  }
}

geoToggle?.addEventListener("change", async () => {
  try {
    const res = await fetch(`${API_BASE}/api/admin/geo-setting`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ is_enabled: geoToggle.checked })
    });
    if (!res.ok) {
      geoToggle.checked = !geoToggle.checked;
    }
  } catch (err) {
    console.error("Update geo failed:", err);
    geoToggle.checked = !geoToggle.checked;
  }
});

/* ================= INIT ================= */
(async function init() {
  loadGeoSetting();
  await loadShifts();
  loadEmployees();
})();
