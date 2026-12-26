import { useRef, useState, useEffect } from "react";
import { Trash2, X, Loader2, Sparkles, Terminal, Play } from "lucide-react";
import { sendAiPrompt } from "../lib/tauri";
import { useIdeStore } from "../store/useIdeStore";
import type { ShellType } from "../types/ide";

const SHELL_OPTIONS: { id: ShellType; label: string; prompt: string }[] = [
  { id: "powershell", label: "PowerShell", prompt: "PS" },
  { id: "pwsh", label: "PowerShell 7", prompt: "PS7" },
  { id: "cmd", label: "CMD", prompt: "CMD" },
  { id: "bash", label: "Git Bash", prompt: "$" },
  { id: "wsl", label: "WSL Bash", prompt: "WSL$" },
  { id: "node", label: "Node REPL", prompt: "node>" },
  { id: "python", label: "Python", prompt: "py>" },
  { id: "sh", label: "sh", prompt: "$" },
];

export function BottomPanel() {
  const {
    workspaceRoot,
    bottomPanelTab,
    toggleBottomPanel,
    terminalEntries,
    terminalRunning,
    terminalShell,
    terminalMode,
    setTerminalShell,
    setTerminalMode,
    runCommand,
    clearTerminal,
    aiConfig,
    sendChatMessage,
  } = useIdeStore();

  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [agentThinking, setAgentThinking] = useState(false);
  const [proposedCmd, setProposedCmd] = useState<string | null>(null);
  const [agentError, setAgentError] = useState("");
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [terminalEntries, terminalRunning, proposedCmd]);

  const shellMeta =
    SHELL_OPTIONS.find((s) => s.id === terminalShell) ?? SHELL_OPTIONS[0];

  const folderName = workspaceRoot
    ? workspaceRoot.split(/[/\\]/).filter(Boolean).pop()
    : "~";

  const handleSubmit = async () => {
    const val = input.trim();
    if (!val || terminalRunning || agentThinking) return;

    if (terminalMode === "command") {
      setHistory((h) => [val, ...h]);
      setHistoryIdx(-1);
      setInput("");
      await runCommand(val, terminalShell);
      return;
    }

    // Agentic mode: translate goal -> shell command
    setAgentThinking(true);
    setAgentError("");
    setProposedCmd(null);
    const profile =
      aiConfig.profiles.find((p) => p.id === aiConfig.activeProfileId) ??
      aiConfig.profiles[0];

    try {
      const reply = await sendAiPrompt({
        profile,
        systemPrompt: `You are an agentic terminal assistant inside Racore++. Convert the user's goal into a SINGLE executable ${shellMeta.label} command for Windows/local shell. Return ONLY the raw command string with NO markdown fences, NO explanation, NO backticks.`,
        messages: [
          {
            role: "user",
            content: `Workspace: ${workspaceRoot}\nShell: ${shellMeta.label}\nGoal: ${val}`,
          },
        ],
        cwd: workspaceRoot || ".",
      });
      const cleaned = reply
        .replace(/^```[a-zA-Z0-9_+-]*\n?/, "")
        .replace(/\n?```$/, "")
        .trim();
      setProposedCmd(cleaned);
    } catch (e) {
      setAgentError(String(e));
    } finally {
      setAgentThinking(false);
    }
  };

  const handleRunProposed = async () => {
    if (!proposedCmd?.trim()) return;
    const cmd = proposedCmd.trim();
    setProposedCmd(null);
    setInput("");
    setHistory((h) => [cmd, ...h]);
    await runCommand(cmd, terminalShell);
  };

  const handleExplainError = (cmd: string, stderr: string) => {
    sendChatMessage(
      `Explain why this ${shellMeta.label} command failed and give me the exact fix:\nCommand: \`${cmd}\`\nError:\n\`\`\`\n${stderr}\n\`\`\``,
      false
    );
  };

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

        <div className="sidebar-actions" style={{ gap: 6 }}>
          {bottomPanelTab === "terminal" && (
            <>
              {/* Dual Mode Switcher: Command | Agentic */}
              <div className="mode-switcher" style={{ marginRight: 2 }}>
                <button
                  className={`mode-pill ${terminalMode === "command" ? "active" : ""}`}
                  onClick={() => setTerminalMode("command")}
                  style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10.5 }}
                >
                  <Terminal size={10} /> Command
                </button>
                <button
                  className={`mode-pill ${terminalMode === "agentic" ? "active" : ""}`}
                  onClick={() => setTerminalMode("agentic")}
                  style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10.5 }}
                >
                  <Sparkles size={10} /> Agentic
                </button>
              </div>

              {/* Shell Type Selector */}
              <select
                className="ai-pill-select"
                value={terminalShell}
                onChange={(e) => setTerminalShell(e.target.value as ShellType)}
                title="Select Shell Type"
                style={{ fontSize: 10.5, padding: "2px 6px" }}
              >
                {SHELL_OPTIONS.map((sh) => (
                  <option key={sh.id} value={sh.id}>
                    {sh.label}
                  </option>
                ))}
              </select>

              <button
                className="icon-btn"
                onClick={() => clearTerminal()}
                title="Clear Terminal"
              >
                <Trash2 size={13} />
              </button>
            </>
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
                Racore++ Dual Terminal ·{" "}
                <strong>{terminalMode === "agentic" ? "Agentic Mode" : "Command Mode"}</strong> ·{" "}
                {shellMeta.label} · {workspaceRoot || "no workspace"}
              </div>
            )}
            {terminalEntries.map((entry) => (
              <div key={entry.id} className="term-entry">
                <div className="term-cmd" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 10, opacity: 0.7 }}>
                    [{(entry.shell ?? terminalShell).toUpperCase()}]
                  </span>
                  <span>
                    {folderName}&gt; {entry.command}
                  </span>
                  {entry.exitCode !== 0 && (
                    <button
                      className="menu-btn"
                      style={{
                        fontSize: 10,
                        padding: "1px 6px",
                        color: "#c586c0",
                        border: "1px solid rgba(197,134,192,0.35)",
                      }}
                      onClick={() =>
                        handleExplainError(entry.command, entry.stderr || entry.stdout)
                      }
                    >
                      <Sparkles size={10} style={{ verticalAlign: "middle", marginRight: 3 }} />
                      Explain Error
                    </button>
                  )}
                </div>
                {entry.stdout && (
                  <pre className="term-stdout">{entry.stdout}</pre>
                )}
                {entry.stderr && (
                  <pre className="term-stderr">{entry.stderr}</pre>
                )}
              </div>
            ))}

            {proposedCmd !== null && (
              <div
                style={{
                  margin: "8px 0",
                  padding: "8px 10px",
                  borderRadius: 7,
                  background: "rgba(79,156,249,0.08)",
                  border: "1px solid rgba(79,156,249,0.35)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 11, color: "var(--accent-blue)", display: "flex", alignItems: "center", gap: 5 }}>
                  <Sparkles size={11} /> Proposed {shellMeta.label} command (editable):
                </div>
                <input
                  className="dark-input"
                  style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}
                  value={proposedCmd}
                  onChange={(e) => setProposedCmd(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleRunProposed();
                    if (e.key === "Escape") setProposedCmd(null);
                  }}
                />
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="primary-btn" style={{ padding: "3px 10px", fontSize: 11 }} onClick={handleRunProposed}>
                    <Play size={11} /> Run Command
                  </button>
                  <button className="secondary-btn" style={{ padding: "3px 10px", fontSize: 11 }} onClick={() => setProposedCmd(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {agentError && (
              <div className="term-stderr" style={{ fontSize: 11.5 }}>{agentError}</div>
            )}

            {(terminalRunning || agentThinking) && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  color: "var(--text-muted)",
                }}
              >
                <Loader2 size={12} className="spin" />{" "}
                {agentThinking ? "Generating command..." : "Running..."}
              </div>
            )}
          </div>

          <div className="term-input-row">
            <span
              className="term-prompt"
              style={{ color: terminalMode === "agentic" ? "#c586c0" : "var(--accent-blue)" }}
            >
              {terminalMode === "agentic" ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <Sparkles size={11} /> AI ({shellMeta.prompt})&gt;
                </span>
              ) : (
                `${shellMeta.prompt} ${folderName}>`
              )}
            </span>
            <input
              dir="auto"
              className="term-input"
              placeholder={
                terminalMode === "agentic"
                  ? `Describe what to do in Arabic or English (e.g. "list large files", "check git status")...`
                  : `Run ${shellMeta.label} command...`
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit();
                if (terminalMode === "command" && e.key === "ArrowUp" && history.length > 0) {
                  const next = Math.min(historyIdx + 1, history.length - 1);
                  setHistoryIdx(next);
                  setInput(history[next]);
                }
                if (terminalMode === "command" && e.key === "ArrowDown") {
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
          [Racore++] Rust Tauri backend ready. Multi-backend AI router & Dual-Mode Terminal online.
        </div>
      )}
    </section>
  );
}
