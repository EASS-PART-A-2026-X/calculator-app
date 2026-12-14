// The narrow icon column (a bottom tab bar on phones). Icons are decorative; every button has a name.

const ICONS = {
  calculator: <path d="M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" />,
  saved: <path d="M5 4h14v17l-7-4-7 4z" />,
  ask: <path d="M4 5h16v11H9l-5 4z" />,
  xray: <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" />,
  settings: <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6" />,
};

function Icon({ name }) {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}

function RailButton({ icon, label, onClick, pressed }) {
  return (
    <button type="button" className="rail-btn" aria-label={label} aria-pressed={pressed} title={label} onClick={onClick}>
      <Icon name={icon} />
    </button>
  );
}

export default function Rail({ onGo, xrayOn, onToggleXray }) {
  return (
    <nav className="rail" aria-label="Main">
      {/* The nav stretches to the full page height (background); the inner column stays in view. */}
      <div className="rail-inner">
      <span className="rail-mark" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 5H7l6 7-6 7h10" />
        </svg>
      </span>
      <span className="rail-divider" aria-hidden="true" />
      <RailButton icon="calculator" label="Calculator" onClick={() => onGo("calculator")} />
      <RailButton icon="saved" label="Saved" onClick={() => onGo("saved")} />
      <RailButton icon="ask" label="Ask the bot" onClick={() => onGo("ask")} />
      <span className="rail-spacer" />
      <RailButton icon="xray" label="X-ray mode" pressed={xrayOn} onClick={onToggleXray} />
      <RailButton icon="settings" label="Settings" onClick={() => onGo("preferences")} />
      </div>
    </nav>
  );
}
