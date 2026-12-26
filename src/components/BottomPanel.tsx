import { useRef, useState, useEffect } from "react";
import { Trash2, X, Loader2 } from "lucide-react";
import { useIdeStore } from "../store/useIdeStore";

export function BottomPanel() {
  const {
    workspaceRoot,
    bottomPanelTab,
    toggleBottomPanel,
    terminalEntries,
    terminalRunning,
    runCommand,
    clearTerminal,
  } = useIdeStore();

  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [terminalEntries, terminalRunning]);

  const handleSubmit = async () => {
    const cmd = input.trim();
    if (!cmd || terminalRunning) return;
    setHistory((h) => [cmd, ...h]);
    setHistoryIdx(-1);
    setInput("");
    await runCommand(cmd);
  };

  const folderName = workspaceRoot
    ? workspaceRoot.split(/[/\\]/).filter(Boolean).pop()
    : "~";

  return (
    <section className="bottom-panel">
      <div className="panel-header">
        <div className="panel-tabs">
          <button
            className={`panel-tab ${bottomPanelTab === "problems" ? "active" : ""}`}
            onClick={() => toggleBottomPanel("problems")}
          >
            Problems
          </button>
          <button
            className={`panel-tab ${bottomPanelTab === "output" ? "active" : ""}`}
            onClick={() => toggleBottomPanel("output")}
          >
            Output
          </button>
          <button
            className={`panel-tab ${bottomPanelTab === "terminal" ? "active" : ""}`}
            onClick={() => toggleBottomPanel("terminal")}
          >
            Terminal
          </button>
        </div>
        <div className="sidebar-actions">
          {bottomPanelTab === "terminal" && (
            <button
              className="icon-btn"
              onClick={() => clearTerminal()}
              title="Clear Terminal"
            >
              <Trash2 size={13} />
            </button>
          )}
          <button
            className="icon-btn"
            onClick={() => toggleBottomPanel()}
            title="Close Panel"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {bottomPanelTab === "terminal" && (
        <>
          <div className="terminal-body" ref={bodyRef}>
            {terminalEntries.length === 0 && (
              <div style={{ color: "var(--text-muted)" }}>
                Racore++ Integrated Terminal (PowerShell) · {workspaceRoot || "no workspace"}
              </div>
            )}
            {terminalEntries.map((entry) => (
              <div key={entry.id} className="term-entry">
                <div className="term-cmd">
                  PS {folderName}&gt; {entry.command}
                </div>
                {entry.stdout && (
                  <pre className="term-stdout">{entry.stdout}</pre>
                )}
                {entry.stderr && (
                  <pre className="term-stderr">{entry.stderr}</pre>
                )}
              </div>
            ))}
            {terminalRunning && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  color: "var(--text-muted)",
                }}
              >
                <Loader2 size={12} className="spin" /> Running...
              </div>
            )}
          </div>
          <div className="term-input-row">
            <span className="term-prompt">PS {folderName}&gt;</span>
            <input
              className="term-input"
              placeholder="Run command (e.g. cargo check, git status, ls)..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit();
                if (e.key === "ArrowUp" && history.length > 0) {
                  const next = Math.min(historyIdx + 1, history.length - 1);
                  setHistoryIdx(next);
                  setInput(history[next]);
                }
                if (e.key === "ArrowDown") {
                  const next = Math.max(historyIdx - 1, -1);
                  setHistoryIdx(next);
                  setInput(next === -1 ? "" : history[next]);
                }
              }}
            />
          </div>
        </>
      )}

      {bottomPanelTab === "problems" && (
        <div className="terminal-body" style={{ color: "var(--text-muted)" }}>
          No problems detected in workspace.
        </div>
      )}

      {bottomPanelTab === "output" && (
        <div className="terminal-body" style={{ color: "var(--text-muted)" }}>
          [Racore++] Rust Tauri backend ready. Multi-backend AI router online (API / Local / CLI / ACP).
        </div>
      )}
    </section>
  );
}
