import { useEffect } from "react";
import { hasActiveSession, recordSessionActivity, SESSION_IDLE_LIMIT_MS } from "../services/authService";

export default function SessionTimeout() {
  useEffect(() => {
    let timer;
    let lastPersistedAt = 0;

    const clearTimer = () => window.clearTimeout(timer);
    const scheduleExpiry = () => {
      clearTimer();
      if (!hasActiveSession()) return;
      const lastActivity = Number(window.sessionStorage.getItem("foodua_last_activity")) || Date.now();
      const remaining = SESSION_IDLE_LIMIT_MS - (Date.now() - lastActivity);
      timer = window.setTimeout(() => {
        if (hasActiveSession()) scheduleExpiry();
      }, Math.max(0, remaining));
    };

    const handleActivity = () => {
      if (!hasActiveSession()) {
        clearTimer();
        return;
      }
      const now = Date.now();
      if (now - lastPersistedAt >= 5000) {
        recordSessionActivity();
        lastPersistedAt = now;
        scheduleExpiry();
      }
    };

    const syncSession = () => {
      lastPersistedAt = Date.now();
      scheduleExpiry();
    };
    const checkOnReturn = () => {
      if (document.visibilityState === "visible") scheduleExpiry();
    };
    const activityEvents = ["pointerdown", "pointermove", "keydown", "touchstart", "scroll"];

    activityEvents.forEach((eventName) => window.addEventListener(eventName, handleActivity, { passive: true }));
    window.addEventListener("foodua:authchange", syncSession);
    document.addEventListener("visibilitychange", checkOnReturn);
    scheduleExpiry();

    return () => {
      clearTimer();
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, handleActivity));
      window.removeEventListener("foodua:authchange", syncSession);
      document.removeEventListener("visibilitychange", checkOnReturn);
    };
  }, []);

  return null;
}
