import { formatResult } from "../calculator.js";
import ServiceStatus from "./ServiceStatus.jsx";
import { useXrayState } from "../xray/useXrayState.js";

// Left column: local history, then the server list (passed in as children), then service status.
export default function Sidebar({ history, onClearHistory, preferences, backend, ai, children }) {
  const xrayTag = useXrayState("History", "ready", `${history.length} ${history.length === 1 ? "item" : "items"}`);
  return (
    <aside className="sidebar">
      <header className="side-head">
        <strong>Calculato</strong>
        <span className="pill">3 services</span>
      </header>

      <section className="side-section" aria-label="Calculation history" data-component="History" data-xray={xrayTag}>
        <div className="side-title-row">
          <div className="side-heading">
            <h2 className="side-title">History</h2>
            <span className="side-sub">this browser</span>
          </div>
          <span className="count">{history.length}</span>
          {history.length > 0 && (
            <button className="link-btn" onClick={onClearHistory} type="button">
              Clear
            </button>
          )}
        </div>
        {history.length ? (
          <ul className="history-list">
            {history.map((item, index) => {
              const shown = item.expression.replaceAll("*", "×").replaceAll("/", "÷");
              return (
                <li key={`${item.expression}-${index}`}>
                  <span title={shown}>{shown}</span>
                  <strong>= {formatResult(item.value, preferences)}</strong>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="side-empty">Your recent results will appear here.</p>
        )}
      </section>

      <div id="saved" tabIndex={-1} className="side-section">
        {children}
      </div>

      <ServiceStatus backend={backend} ai={ai} />
    </aside>
  );
}
