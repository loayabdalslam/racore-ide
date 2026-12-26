import { Wrench, CheckCircle2, Brain, Loader2 } from "lucide-react";
import type { ChatMessage } from "../types/ide";

export function StreamDetails({ msg }: { msg: ChatMessage }) {
  const hasThinking = Boolean(msg.thinking && msg.thinking.trim().length > 0);
  const hasTools = Boolean(msg.toolEvents && msg.toolEvents.length > 0);
  const hasStatus = Boolean(msg.streaming && msg.statusText);

  if (!hasThinking && !hasTools && !hasStatus) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
      {hasStatus && (
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 11,
            color: "var(--accent-blue)",
          }}
        >
          <Loader2 size={11} className="spin" />
          <span>{msg.statusText}</span>
        </div>
      )}

      {hasThinking && (
        <details
          open={msg.streaming}
          style={{
            background: "rgba(197, 134, 192, 0.06)",
            border: "1px solid rgba(197, 134, 192, 0.25)",
            borderRadius: 6,
            padding: "5px 9px",
            fontSize: 11.5,
          }}
        >
          <summary
            style={{
              cursor: "pointer",
              color: "#c586c0",
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontWeight: 500,
              userSelect: "none",
            }}
          >
            <Brain size={12} /> Thinking / Reasoning
          </summary>
          <div
            dir="auto"
            style={{
              marginTop: 6,
              whiteSpace: "pre-wrap",
              color: "var(--text-secondary)",
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              lineHeight: 1.5,
              maxHeight: 180,
              overflowY: "auto",
            }}
          >
            {msg.thinking}
          </div>
        </details>
      )}

      {hasTools && (
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {msg.toolEvents!.map((ev, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                fontFamily: "var(--font-mono)",
                padding: "3px 8px",
                borderRadius: 5,
                background:
                  ev.kind === "tool_result"
                    ? "rgba(115, 201, 145, 0.08)"
                    : "rgba(79, 156, 249, 0.08)",
                border:
                  ev.kind === "tool_result"
                    ? "1px solid rgba(115, 201, 145, 0.22)"
                    : "1px solid rgba(79, 156, 249, 0.22)",
                color: ev.kind === "tool_result" ? "#73c991" : "#93c5fd",
              }}
            >
              {ev.kind === "tool_result" ? (
                <CheckCircle2 size={11} style={{ flexShrink: 0 }} />
              ) : (
                <Wrench size={11} style={{ flexShrink: 0 }} />
              )}
              <strong style={{ flexShrink: 0 }}>{ev.toolName || ev.kind}</strong>
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: "var(--text-secondary)",
                  flex: 1,
                }}
              >
                {ev.content}
              </span>
              <span style={{ color: "var(--text-muted)", fontSize: 10 }}>
                {ev.elapsedMs}ms
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
