import { Component, StrictMode, useEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { HISTORY_LIMIT, loadHistory, saveHistory } from "./history.js";
import { loadPreferences } from "./preferences.js";
import { activateServiceWorker, registerServiceWorker } from "./pwa.js";
import AskAi from "./AskAi.jsx";
import Calculator from "./Calculator.jsx";
import SavedCalculations from "./SavedCalculations.jsx";
import Rail from "./layout/Rail.jsx";
import Sidebar from "./layout/Sidebar.jsx";
import TopBar from "./layout/TopBar.jsx";
import { useBackendHealth } from "./layout/useHealth.js";
import { initAnalytics } from "./analytics.js";
import XrayPanel from "./xray/XrayPanel.jsx";
import { isOn, setOn, subscribe } from "./xray/xrayStore.js";

class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app-shell">
        <section className="calculator-card" role="alert">
          <p className="eyebrow">Something went wrong</p>
          <h1>Calculator</h1>
          <p>The calculator hit an unexpected error. Reloading usually fixes it.</p>
          <button className="reset-preferences" onClick={() => window.location.reload()} type="button">
            Reload
          </button>
        </section>
      </main>
    );
  }
}

// Rail buttons jump to a region. Preferences is a <details>, so open it first.
function goTo(id) {
  const target = document.getElementById(id);
  if (!target) return;
  if (target.tagName === "DETAILS") target.open = true;
  target.scrollIntoView({ block: "start" });
  target.focus({ preventScroll: true });
}

// App only composes the regions and owns the state two regions share.
function App() {
  const [history, setHistory] = useState(() => loadHistory());
  const [preferences, setPreferences] = useState(() => loadPreferences());
  const [updateRegistration, setUpdateRegistration] = useState(null);
  const [savedVersion, setSavedVersion] = useState(0); // bumped when the chat saves, so the list reloads
  const [prefill, setPrefill] = useState(null); // numbers the chat sends to the create form
  const [ai, setAi] = useState("unknown"); // "unknown" | "online" | "offline", from the last Ask
  const backend = useBackendHealth();
  const xray = useSyncExternalStore(subscribe, isOn); // re-renders only when the flag flips

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    registerServiceWorker({ onUpdateAvailable: setUpdateRegistration }).catch(() => {
      // Local calculations remain available when service-worker registration is unavailable.
    });
  }, []);

  const addHistory = (entry) => setHistory((items) => [entry, ...items].slice(0, HISTORY_LIMIT));

  return (
    <div className={`app ${xray ? "xray-on" : ""}`}>
      {updateRegistration && (
        <aside className="update-banner" role="status">
          <span><strong>Update ready.</strong> Refresh when you are ready; your current expression will be kept.</span>
          <div>
            <button onClick={() => setUpdateRegistration(null)} type="button">Later</button>
            <button onClick={() => activateServiceWorker(updateRegistration)} type="button">Refresh</button>
          </div>
        </aside>
      )}
      <Rail onGo={goTo} xrayOn={xray} onToggleXray={() => setOn(!xray)} />
      <Sidebar
        history={history}
        onClearHistory={() => setHistory([])}
        preferences={preferences}
        backend={backend}
        ai={ai}
      >
        <SavedCalculations refreshKey={savedVersion} prefill={prefill} />
      </Sidebar>
      <main className="main">
        <TopBar backend={backend} />
        <div className="main-row">
          <Calculator preferences={preferences} setPreferences={setPreferences} onCalculated={addHistory} />
          <AskAi
            onSaved={() => setSavedVersion((n) => n + 1)}
            onAiResult={(ok) => setAi(ok ? "online" : "offline")}
            onEditNumbers={(answer) => setPrefill({ ...answer })}
          />
        </div>
      </main>
      {xray && <XrayPanel />}
    </div>
  );
}

initAnalytics(import.meta.env.VITE_POSTHOG_KEY, import.meta.env.VITE_POSTHOG_HOST);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
