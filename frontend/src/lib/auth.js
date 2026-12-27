// Central place for reading/writing the two tokens the backend issues.
//
// accessToken  -> short-lived (15m), sent as "Authorization: Bearer <token>"
// refreshToken -> long-lived (7d), sent only to POST /auth/refresh and
//                 POST /auth/logout
//
// Both are kept in localStorage so a page refresh doesn't log the user
// out. This is a student project leaderboard, not a banking app, so the
// simplicity/UX tradeoff of localStorage over in-memory-only storage is
// intentional and matches the backend's bearer-token design (no cookies
// are set by the API).

const ACCESS_TOKEN_KEY = "campuscode_access_token";
const REFRESH_TOKEN_KEY = "campuscode_refresh_token";
const USER_CACHE_KEY = "campuscode_cached_user";

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getCachedUser() {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCachedUser(user) {
  try {
    if (user) {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    // Ignore quota or security exceptions in restricted browsers
  }
}

export function setTokens({ accessToken, refreshToken }) {
  if (accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function setAccessToken(accessToken) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
}

export function clearChatSessions() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key === "campuscode_ai_messages" || key.startsWith("campuscode_ai_messages:")) {
        sessionStorage.removeItem(key);
      }
    }
  } catch {}
}

export function onAccountChange(callback) {
  const listener = event => {
    if (event.storageArea === localStorage && (event.key === USER_CACHE_KEY || event.key === null)) {
      callback(getCachedUser());
    }
  };
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

export function clearTokens() {
  clearChatSessions();
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_CACHE_KEY);
}

export function hasSession() {
  return Boolean(getRefreshToken());
}
