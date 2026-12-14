export default function TopBar({ backend }) {
  const label = backend === "online" ? "Backend online" : backend === "offline" ? "Backend offline" : "Checking backend";
  return (
    <header className="topbar">
      <div>
        <h1>Calculator</h1>
        <p className="topbar-sub">Tap the keys or ask the bot in words</p>
      </div>
      <span className={`pill pill-${backend}`}>
        <span className="dot" aria-hidden="true" />
        {label}
      </span>
    </header>
  );
}
