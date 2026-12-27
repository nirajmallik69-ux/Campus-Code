// ============================================================
// CAMPUS CODE — CENTRAL API LAYER
//
// Every network call in the app goes through `request()` below.
// No component should build a fetch URL by hand — this file is
// the single source of truth for how we talk to the backend.
//
// Endpoints mirror the uploaded backend exactly:
//   /api/auth/*         (routes/authRoutes.js)
//   /api/leetcode/*     (routes/leetcodeRoutes.js)
//   /api/leaderboard/*  (routes/leaderboardRoutes.js)
//   /api/students/*     (routes/studentRoutes.js)
//   /api/admin/*        (routes/adminRoutes.js)
// ============================================================

import {
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  clearTokens
} from "./auth";

export const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export class ApiError extends Error {
  constructor(message, { status, data } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

// Fired when a refresh attempt fails so AuthContext can clear
// state and send the user back to /auth without every call site
// needing to know about token mechanics.
function announceSessionExpired() {
  window.dispatchEvent(new CustomEvent("campuscode:session-expired"));
}

let refreshPromise = null;

async function performRefresh() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return { ok: false, reason: "NO_TOKEN" };

  // Multiple 401s can land at once (e.g. a page firing several
  // requests on mount) - make sure we only ever refresh once.
  if (!refreshPromise) {
    refreshPromise = fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken })
    })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          return { ok: false, reason: "EXPIRED" };
        }
        if (!res.ok) {
          return { ok: false, reason: "SERVER_ERROR" };
        }
        const data = await res.json();
        if (data?.accessToken) {
          setAccessToken(data.accessToken);
          return { ok: true, accessToken: data.accessToken };
        }
        return { ok: false, reason: "INVALID_RESPONSE" };
      })
      .catch(() => {
        // Network drop / device offline
        return { ok: false, reason: "NETWORK_ERROR" };
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

async function parseBody(res) {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function readChatStream(res, onDelta) {
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let reply = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (pending + value).split("\n");
      pending = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.error) throw new ApiError(event.error, { data: event });
        if (event.done && reply.trim()) return { ...event, reply: reply.trim() };
        if (event.text) {
          reply += event.text;
          onDelta(reply);
        }
      }
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
  } finally {
    reader.releaseLock();
  }
  throw new ApiError("The connection closed before the reply finished. Please retry.");
}

// @param {string} path        e.g. "/auth/send-otp"
// @param {object} options
// @param {string} options.method
// @param {object} options.body        plain object -> sent as JSON
// @param {FormData} options.formData  sent as multipart/form-data
// @param {boolean} options.auth       attach the access token (default true)
// @param {boolean} options.isRetry    internal - prevents infinite refresh loops
export async function request(
  path,
  { method = "GET", body, formData, auth = true, signal, onDelta, isRetry = false } = {}
) {
  const headers = {};
  let requestBody;

  if (formData) {
    requestBody = formData; // browser sets the multipart boundary itself
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  const token = auth ? getAccessToken() : null;
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      signal,
      body: requestBody
    });
  } catch {
    throw new ApiError("Unable to connect to Campus Code. Check your connection and try again.");
  }

  // Expired/invalid access token on an authenticated call -> try a
  // single silent refresh, then retry the original request once.
  if ((res.status === 401 || res.status === 403) && auth && token && !isRetry) {
    const refreshResult = await performRefresh();
    if (refreshResult.ok) {
      return request(path, { method, body, formData, auth, signal, onDelta, isRetry: true });
    }
    // Only wipe stored session if the refresh token was explicitly rejected or missing
    if (refreshResult.reason === "EXPIRED" || refreshResult.reason === "NO_TOKEN") {
      clearTokens();
      announceSessionExpired();
      throw new ApiError("Your session has expired. Please log in again.", { status: 401 });
    }
    // Temporary network drop / server error: preserve tokens and throw connection error
    throw new ApiError("Unable to connect to Campus Code. Check your connection and try again.", { status: 503 });
  }

  if (res.ok && onDelta && res.headers.get("content-type")?.includes("application/x-ndjson")) {
    return readChatStream(res, onDelta);
  }
  const data = await parseBody(res);

  if (!res.ok) {
    const message = data?.message || "Something went wrong. Please try again.";
    throw new ApiError(message, { status: res.status, data });
  }

  return data;
}

// ------------------------------------------------------------
// AUTH
// ------------------------------------------------------------

export const authApi = {
  sendOtp: (email) => request("/auth/send-otp", { method: "POST", body: { email }, auth: false }),

  verifyOtp: (email, otp) =>
    request("/auth/verify-otp", { method: "POST", body: { email, otp }, auth: false }),

  completeProfile: (payload) =>
    request("/auth/complete-profile", { method: "POST", body: payload }),

  updateProfile: (payload) =>
    request("/auth/update-profile", { method: "PATCH", body: payload }),

  refresh: (refreshToken) =>
    request("/auth/refresh", { method: "POST", body: { refreshToken }, auth: false }),

  logout: (refreshToken) =>
    request("/auth/logout", { method: "POST", body: { refreshToken }, auth: false }),

  me: () => request("/auth/me")
};

// ------------------------------------------------------------
// LEETCODE
// ------------------------------------------------------------

export const leetcodeApi = {
  getStats: () => request("/leetcode/stats")
};

// ------------------------------------------------------------
// LEADERBOARD
// ------------------------------------------------------------

// The hero, campus totals and unfiltered table can share the same in-flight page.
const campusRequests = new Map();

export const leaderboardApi = {
  campus: ({ page = 1, limit = 10, search = "", platform = "all", branch = "all", refresh = 0 } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (search) params.set("search", search);
    if (platform && platform !== "all") params.set("platform", platform);
    if (branch && branch !== "all") params.set("branch", branch);
    const path = `/leaderboard/campus?${params.toString()}`;
    const key = refresh + ":" + path;
    if (!campusRequests.has(key)) {
      campusRequests.set(key, request(path, { auth: false }).finally(() => campusRequests.delete(key)));
    }
    return campusRequests.get(key);
  },

  year: (year, { page = 1, limit = 10, search = "", platform = "all", branch = "all" } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (search) params.set("search", search);
    if (platform && platform !== "all") params.set("platform", platform);
    if (branch && branch !== "all") params.set("branch", branch);
    return request(`/leaderboard/campus/year/${year}?${params.toString()}`, { auth: false });
  },

  me: () => request("/leaderboard/me")
};

// ------------------------------------------------------------
// STUDENTS
// ------------------------------------------------------------

export const studentApi = {
  me: () => request("/students/me"),

  sync: () => request("/students/me/sync", { method: "POST" }),

  deleteAccount: () => request("/students/me", { method: "DELETE" }),

  publicProfile: (sicId) => request(`/students/${encodeURIComponent(sicId)}`, { auth: false }),
  comparisonProfile: (sicId) => request(`/students/compare/${encodeURIComponent(sicId)}`),

  uploadProfilePicture: (sicId, file) => {
    const formData = new FormData();
    formData.append("profilePicture", file);
    return request(`/students/${encodeURIComponent(sicId)}/profile-picture`, {
      method: "PATCH",
      formData
    });
  },

  getAdmins: () => request("/students/admins")
};

// ------------------------------------------------------------
// ADMIN
// ------------------------------------------------------------

export const adminApi = {
  contributors: () => request("/admin/contributors"),
  setContributorHidden: (id, hidden) =>
    request(`/admin/contributors/${id}`, { method: "PATCH", body: { hidden } }),
  stats: () => request("/admin/stats"),

  listAdmins: () => request("/admin/admins"),

  listStudents: ({ page = 1, limit = 10, search = "", year } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (search) params.set("search", search);
    if (year) params.set("year", year);
    return request(`/admin/students?${params.toString()}`);
  },

  studentDetail: (id) => request(`/admin/students/${id}`),

  updateStudent: (id, payload) =>
    request(`/admin/students/${id}`, { method: "PATCH", body: payload }),

  updatePlatformStats: (id, payload) =>
    request(`/admin/students/${id}/platform-stats`, { method: "PATCH", body: payload }),

  deleteStudent: (id) => request(`/admin/students/${id}`, { method: "DELETE" }),

  syncStudent: (id) => request(`/admin/sync/student/${id}`, { method: "POST" }),

  syncAll: (force = false) =>
    request("/admin/sync/all", { method: "POST", body: { force } }),

  runYearProgression: () => request("/admin/run-year-progression", { method: "POST" }),

  auditLog: ({ page = 1, limit = 20, type = "" } = {}) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (type) params.set("type", type);
    return request(`/admin/audit-log?${params.toString()}`);
  }
};

// ------------------------------------------------------------
// AI CODE MENTOR
// ------------------------------------------------------------

export const aiApi = {
  coach: (signal) => request("/ai/coach", { signal }),
  getCredits: (signal) => request("/ai/credits", { signal }),
  chat: ({ message, history = [], signal, onDelta, regenerate }) =>
    request("/ai/chat", { signal, onDelta, method: "POST", body: { message, history, stream: Boolean(onDelta), regenerate } })
};
