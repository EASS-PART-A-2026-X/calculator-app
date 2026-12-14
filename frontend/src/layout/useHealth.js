import { useEffect, useState } from "react";
import { checkHealth } from "../api.js";

// "checking" | "online" | "offline". Polls every 15 s and again when the tab regains focus.
export function useBackendHealth(intervalMs = 15000) {
  const [state, setState] = useState("checking");
  useEffect(() => {
    let stopped = false;
    const check = async () => {
      const ok = await checkHealth();
      if (!stopped) setState(ok ? "online" : "offline");
    };
    check();
    const timer = window.setInterval(check, intervalMs);
    window.addEventListener("focus", check);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [intervalMs]);
  return state;
}
