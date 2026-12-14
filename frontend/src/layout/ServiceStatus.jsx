// One dot per service. The browser never calls the AI service directly, so its status is simply
// the outcome of the last "Ask the bot" request ("unknown" until the first one).
const WORDS = { online: "online", offline: "unavailable", unknown: "not used yet", checking: "checking" };

function Row({ name, state }) {
  return (
    <li className="status-row">
      <span className={`dot dot-${state}`} aria-hidden="true" />
      <span>{name}</span>
      <span className="status-word">{WORDS[state]}</span>
    </li>
  );
}

export default function ServiceStatus({ backend, ai }) {
  return (
    <section className="status-card" aria-label="Service status">
      <h3 className="side-title">Status</h3>
      <ul>
        <Row name="Frontend" state="online" />
        <Row name="Backend" state={backend} />
        <Row name="AI service" state={ai} />
      </ul>
    </section>
  );
}
