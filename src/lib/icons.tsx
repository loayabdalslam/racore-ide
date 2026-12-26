export function FileIcon({
  name,
  size = 14,
}: {
  name: string;
  size?: number;
}) {
  const lower = name.toLowerCase();

  // TypeScript / TSX
  if (lower.endsWith(".tsx") || lower.endsWith(".ts")) {
    const isTsx = lower.endsWith(".tsx");
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill={isTsx ? "#0284c7" : "#3178c6"} />
        <text x="12" y="16" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="700" fontFamily="monospace">
          {isTsx ? "TX" : "TS"}
        </text>
      </svg>
    );
  }

  // JavaScript / JSX
  if (lower.endsWith(".jsx") || lower.endsWith(".js") || lower.endsWith(".mjs")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#f7df1e" />
        <text x="12" y="16" textAnchor="middle" fill="#181818" fontSize="10" fontWeight="800" fontFamily="monospace">
          JS
        </text>
      </svg>
    );
  }

  // Rust
  if (lower.endsWith(".rs")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <circle cx="12" cy="12" r="9" fill="#ce412b" fillOpacity="0.18" stroke="#dea584" strokeWidth="1.6" />
        <text x="12" y="15.5" textAnchor="middle" fill="#f4b18a" fontSize="9" fontWeight="800" fontFamily="monospace">
          RS
        </text>
      </svg>
    );
  }

  // Python
  if (lower.endsWith(".py")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#3776ab" />
        <circle cx="9" cy="8" r="1.4" fill="#ffd43b" />
        <circle cx="15" cy="16" r="1.4" fill="#fff" />
        <text x="12" y="15" textAnchor="middle" fill="#ffd43b" fontSize="8.5" fontWeight="700" fontFamily="monospace">
          PY
        </text>
      </svg>
    );
  }

  // JSON
  if (lower.endsWith(".json")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#292929" stroke="#cbcb41" strokeWidth="1.2" />
        <text x="12" y="16" textAnchor="middle" fill="#cbcb41" fontSize="11" fontWeight="700" fontFamily="monospace">
          {"{}"}
        </text>
      </svg>
    );
  }

  // TOML / YAML / INI
  if (lower.endsWith(".toml") || lower.endsWith(".yaml") || lower.endsWith(".yml")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#3a2f20" stroke="#e5a54b" strokeWidth="1.2" />
        <text x="12" y="15.5" textAnchor="middle" fill="#e5a54b" fontSize="8" fontWeight="700" fontFamily="monospace">
          CFG
        </text>
      </svg>
    );
  }

  // CSS
  if (lower.endsWith(".css") || lower.endsWith(".scss")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#264de4" />
        <text x="12" y="15.5" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700" fontFamily="monospace">
          #
        </text>
      </svg>
    );
  }

  // HTML
  if (lower.endsWith(".html") || lower.endsWith(".htm")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#e34c26" />
        <text x="12" y="15.5" textAnchor="middle" fill="#fff" fontSize="8.5" fontWeight="700" fontFamily="monospace">
          &lt;/&gt;
        </text>
      </svg>
    );
  }

  // Markdown
  if (lower.endsWith(".md")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <rect x="2" y="4" width="20" height="16" rx="3" fill="#222" stroke="#8f8f8f" strokeWidth="1.3" />
        <text x="12" y="15" textAnchor="middle" fill="#e6e6e6" fontSize="8.5" fontWeight="700" fontFamily="monospace">
          MD
        </text>
      </svg>
    );
  }

  // Default
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
      <path d="M6 2h8l5 5v15H6V2z" fill="#232323" stroke="#6e6e6e" strokeWidth="1.4" />
      <path d="M14 2v5h5" stroke="#6e6e6e" strokeWidth="1.4" />
    </svg>
  );
}

export function RacoreLogo({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <polygon
        points="12,2 21,7 21,17 12,22 3,17 3,7"
        stroke="url(#rcg)"
        strokeWidth="1.8"
        fill="#141414"
      />
      <polygon points="12,7 16,12 12,17 8,12" fill="#e6e6e6" />
      <defs>
        <linearGradient id="rcg" x1="3" y1="2" x2="21" y2="22">
          <stop offset="0%" stopColor="#4f9cf9" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function AgentBadgeIcon({ agent }: { agent: string }) {
  const map: Record<string, { bg: string; fg: string; label: string }> = {
    claude: { bg: "rgba(217,119,87,0.18)", fg: "#e08b6f", label: "CL" },
    codex: { bg: "rgba(16,163,127,0.18)", fg: "#34d399", label: "CX" },
    antigravity: { bg: "rgba(79,156,249,0.2)", fg: "#60a5fa", label: "AG" },
    goose: { bg: "rgba(197,134,192,0.2)", fg: "#c586c0", label: "GS" },
    cursor: { bg: "rgba(255,255,255,0.12)", fg: "#e6e6e6", label: "CR" },
    racore: { bg: "rgba(139,92,246,0.2)", fg: "#a78bfa", label: "RC" },
  };
  const cfg = map[agent.toLowerCase()] ?? {
    bg: "rgba(161,161,161,0.15)",
    fg: "#a1a1a1",
    label: "AI",
  };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 20,
        height: 20,
        borderRadius: 5,
        background: cfg.bg,
        color: cfg.fg,
        fontSize: 9,
        fontWeight: 700,
        fontFamily: "var(--font-mono)",
        flexShrink: 0,
      }}
    >
      {cfg.label}
    </span>
  );
}
