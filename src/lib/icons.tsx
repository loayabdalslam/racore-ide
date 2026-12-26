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

const MONO_ICONS = new Set([
  "openai",
  "anthropic",
  "ollama",
  "openrouter",
  "cursor",
  "groq",
  "xai",
  "goose",
]);

export function resolveProviderIcon(hint: string): {
  key: string;
  src: string;
  mono: boolean;
} | null {
  const h = hint.toLowerCase();
  const map: [string, string[]][] = [
    ["codex", ["codex"]],
    ["claude", ["claude"]],
    ["anthropic", ["anthropic"]],
    ["openai", ["openai", "gpt-4", "gpt-3", "o1", "o3", "o4"]],
    ["gemini", ["gemini", "antigravity", "agy", "google"]],
    ["ollama", ["ollama", "qwen", "llama", "coder:"]],
    ["openrouter", ["openrouter"]],
    ["cursor", ["cursor"]],
    ["deepseek", ["deepseek"]],
    ["mistral", ["mistral"]],
    ["meta", ["meta", "llama"]],
    ["groq", ["groq"]],
    ["xai", ["xai", "grok"]],
    ["goose", ["goose"]],
  ];
  for (const [key, needles] of map) {
    if (needles.some((n) => h.includes(n))) {
      return {
        key,
        src: `/icons/providers/${key}.svg`,
        mono: MONO_ICONS.has(key),
      };
    }
  }
  return null;
}

export function ProviderIcon({
  name,
  size = 15,
}: {
  name: string;
  size?: number;
}) {
  const info = resolveProviderIcon(name);
  if (!info) {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: size,
          height: size,
          borderRadius: 4,
          background: "rgba(139,92,246,0.2)",
          color: "#a78bfa",
          fontSize: Math.max(8, size * 0.52),
          fontWeight: 700,
          fontFamily: "var(--font-mono)",
          flexShrink: 0,
        }}
      >
        AI
      </span>
    );
  }
  return (
    <img
      src={info.src}
      alt={info.key}
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        flexShrink: 0,
        filter: info.mono ? "invert(1) brightness(0.92)" : undefined,
      }}
    />
  );
}

export function AgentBadgeIcon({ agent }: { agent: string }) {
  const info = resolveProviderIcon(agent);
  if (info) {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 22,
          height: 22,
          borderRadius: 6,
          background: "rgba(255,255,255,0.06)",
          border: "1px solid var(--border-subtle)",
          flexShrink: 0,
        }}
      >
        <ProviderIcon name={agent} size={14} />
      </span>
    );
  }
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 22,
        height: 22,
        borderRadius: 6,
        background: "rgba(139,92,246,0.18)",
        color: "#a78bfa",
        fontSize: 9,
        fontWeight: 700,
        fontFamily: "var(--font-mono)",
        flexShrink: 0,
      }}
    >
      RC
    </span>
  );
}
