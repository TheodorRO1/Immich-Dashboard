export function Logo({ size = 38 }: { size?: number }) {
  return (
    <div className="logo" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="logo-bg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8B8CFF" />
            <stop offset="0.55" stopColor="#6E7BF2" />
            <stop offset="1" stopColor="#35C9C0" />
          </linearGradient>
          <linearGradient id="logo-bar" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.62" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#logo-bg)" />
        <rect x="2" y="2" width="44" height="44" rx="13" stroke="white" strokeOpacity="0.22" />
        <rect x="12" y="25" width="5.5" height="11" rx="2.2" fill="url(#logo-bar)" />
        <rect x="21.25" y="18" width="5.5" height="18" rx="2.2" fill="url(#logo-bar)" />
        <rect x="30.5" y="11" width="5.5" height="25" rx="2.2" fill="url(#logo-bar)" />
      </svg>
    </div>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="wordmark">
      <Logo size={compact ? 32 : 38} />
      <div className="wordmark__text">
        <strong>Immich<span>Dashboard</span></strong>
        {!compact && <small>SERVER CONTROL</small>}
      </div>
    </div>
  );
}
