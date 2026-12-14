import { useEffect } from "react";
import { reportState } from "./xrayStore.js";

// A component calls this with its name and current state. It reports to the store and returns the
// text for its outline tag, which the component puts on its root as data-xray.
export function useXrayState(component, state, detail) {
  useEffect(() => {
    reportState(component, state, detail);
  }, [component, state, detail]);
  return detail ? `${component} · ${state} · ${detail}` : `${component} · ${state}`;
}
