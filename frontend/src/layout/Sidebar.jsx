import { formatResult } from "../calculator.js";
import ServiceStatus from "./ServiceStatus.jsx";

// Left column: local history, then the server list (passed in as children), then service status.
export default function Sidebar({ history, onClearHistory, preferences, backend, ai, children }) {
  return (
    <aside className="sidebar">
      <header className="side-head">
        <strong>Calculato</strong>
        <span className="pill">3 services</span>
      </header>

      <section className="side-section" aria-label="Calculation history">
        <div className="side-title-row">
          <h2 className="side-title">History · this browser</h2>
          <span className="count">{history.length}</span>
          {history.length > 0 && (
            <button className="link-btn" onClick={onClearHistory} type="button">
              Clear
            </button>
          )}
        </div>
        {history.length ? (
          <ul className="history-list">
            {history.map((item, index) => (
              <li key={`${item.expression}-${index}`}>
                <span>{item.expression.replaceAll("*", "×").replaceAll("/", "÷")}</span>
                <strong>= {formatResult(item.value, preferences)}</strong>
              </li>
            ))}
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
