import { useSyncExternalStore } from "react";
import { getSnapshot, subscribe } from "./xrayStore.js";

// 2xx green, 4xx amber, 5xx / ERR / TIMEOUT red.
function statusClass(status) {
  if (typeof status === "number" && status < 400) return "s-ok";
  if (typeof status === "number" && status < 500) return "s-warn";
  return "s-bad";
}

const time = (at) => new Date(at).toLocaleTimeString([], { hour12: false });

function Section({ title, empty, children }) {
  return (
    <section className="xray-section">
      <h3>{title}</h3>
      {children.length ? <ul>{children}</ul> : <p className="xray-empty">{empty}</p>}
    </section>
  );
}

// The inspector column. Only rendered while X-ray mode is on.
export default function XrayPanel() {
  const { requests, states, events } = useSyncExternalStore(subscribe, getSnapshot);
  return (
    <aside className="inspector" aria-label="X-ray inspector">
      <h2 className="xray-title">X-ray</h2>
      <p className="xray-sub">What the page is made of, what it is doing, and what it asks the server.</p>

      <Section title="Components and state" empty="No components reported yet.">
        {Object.entries(states).map(([name, { state, detail }]) => (
          <li key={name}>
            <span className="xray-name">{name}</span> <span className="xray-state">{state}</span>
            {detail ? <span className="xray-detail"> {detail}</span> : null}
          </li>
        ))}
      </Section>

      <Section title="Network" empty="No requests yet. Save a calculation or ask the bot.">
        {requests.map((r, i) => (
          <li key={`${r.at}-${i}`}>
            <span className="xray-method">{r.method}</span> <span className="xray-path">{r.path}</span>{" "}
            <span className={`xray-status ${statusClass(r.status)}`}>{r.status}</span>{" "}
            <span className="xray-ms">{r.ms} ms</span>
          </li>
        ))}
      </Section>

      <Section title="Analytics events" empty="No events yet.">
        {events.map((e, i) => (
          <li key={`${e.at}-${i}`}>
            <span className="xray-ms">{time(e.at)}</span> <span className="xray-name">{e.name}</span>
            {e.props ? <span className="xray-detail"> {JSON.stringify(e.props)}</span> : null}
          </li>
        ))}
      </Section>

      <p className="xray-tip">
        Tip: stop the ai-service and ask again. A 503 appears under Network, and saving still works.
      </p>
    </aside>
  );
}
