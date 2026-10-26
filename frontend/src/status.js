export const STATUS_CONFIG = {
  loading: {
    label: "Loading",
    message: "Restoring your calculator…",
  },
  ready: {
    label: "Ready",
    message: "Ready to calculate.",
  },
  saved: {
    label: "Saved",
    message: "Calculation saved to this session.",
  },
  offline: {
    label: "Offline",
    message: "Offline mode. Calculations still work on this device.",
  },
  degraded: {
    label: "Degraded",
    message: "Some services are unavailable. You can keep calculating locally.",
  },
  error: {
    label: "Error",
    message: "Something went wrong. Check the expression and try again.",
  },
};

export const STATUS_TRANSITIONS = {
  loading: ["ready", "offline", "error"],
  ready: ["loading", "saved", "offline", "degraded", "error"],
  saved: ["ready", "offline", "degraded", "error"],
  offline: ["ready", "saved", "error"],
  degraded: ["ready", "saved", "offline", "error"],
  error: ["ready", "saved", "offline", "degraded"],
};

export function getStatus(status, detail = "") {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.ready;
  return {
    ...config,
    message: detail || config.message,
  };
}

