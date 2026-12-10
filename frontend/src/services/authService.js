import axios from "axios";

const authApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5050/api",
  headers: { "Content-Type": "application/json" },
  timeout: 60000,
});

const TOKEN_KEY = "foodua_access_token";
const USER_KEY = "foodua_user";
const LAST_ACTIVITY_KEY = "foodua_last_activity";
export const SESSION_IDLE_LIMIT_MS = 30 * 60 * 1000;

function saveSession(data) {
  window.sessionStorage.setItem(TOKEN_KEY, data.token);
  window.sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
  window.sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  window.dispatchEvent(new Event("foodua:authchange"));
  return data.user;
}

export async function loginUser(credentials) {
  const { data } = await authApi.post("/auth/login", credentials);
  return saveSession(data);
}

export async function registerUser(details) {
  const { data } = await authApi.post("/auth/register", details);
  return saveSession(data);
}

export function getAccessToken() {
  if (!hasActiveSession()) return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function getCurrentUser() {
  if (!hasActiveSession()) return null;
  try {
    return JSON.parse(window.sessionStorage.getItem(USER_KEY) || "null");
  } catch {
    return null;
  }
}

export function hasActiveSession() {
  const token = window.sessionStorage.getItem(TOKEN_KEY);
  const user = window.sessionStorage.getItem(USER_KEY);
  if (!token || !user) return false;
  const lastActivity = Number(window.sessionStorage.getItem(LAST_ACTIVITY_KEY));
  if (!lastActivity) {
    // Existing sessions receive a fresh inactivity window after this update.
    window.sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
    return true;
  }
  if (Date.now() - lastActivity >= SESSION_IDLE_LIMIT_MS) {
    logoutUser();
    return false;
  }
  return true;
}

export function recordSessionActivity() {
  if (window.sessionStorage.getItem(TOKEN_KEY) && window.sessionStorage.getItem(USER_KEY)) {
    window.sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  }
}

export async function refreshCurrentUser() {
  const token = getAccessToken();
  if (!token) return null;
  try {
    const { data } = await authApi.get("/auth/me", { headers: { Authorization: `Bearer ${token}` } });
    window.sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
    window.dispatchEvent(new Event("foodua:authchange"));
    return data.user;
  } catch (error) {
    if (error.response?.status === 401) logoutUser();
    throw error;
  }
}

export function logoutUser() {
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(LAST_ACTIVITY_KEY);
  window.dispatchEvent(new Event("foodua:authchange"));
}

export function getAuthError(error) {
  return error.response?.data?.message || "Не вдалося зв’язатися із сервером. Перевір, чи запущений backend.";
}
