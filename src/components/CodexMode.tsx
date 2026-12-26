import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Plus,
  Trash2,
  FolderOpen,
  Settings,
  Sparkles,
  Copy,
  Check,
  Code2,
  Loader2,
  Folder,
} from "lucide-react";
import { AgentBadgeIcon, ProviderIcon, RacoreLogo } from "../lib/icons";
import { useIdeStore } from "../store/useIdeStore";
import type { AiMode } from "../types/ide";
import { StreamDetails } from "./StreamDetails";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface CodeSegment {
  type: "text" | "code";
  lang?: string;
  content: string;
}

function parseContent(raw: string): CodeSegment[] {
  const regex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  const parts: CodeSegment[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    if (match.index > last) {
      parts.push({ type: "text", content: raw.slice(last, match.index) });
    }
    parts.push({
      type: "code",
      lang: match[1] || "text",
      content: match[2].replace(/\n$/, ""),
    });
    last = match.index + match[0].length;
  }
  if (last < raw.length) {
    parts.push({ type: "text", content: raw.slice(last) });
  }
  return parts;
}

function CodexCodeBlock({ lang, content }: { lang: string; content: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="ai-code-block" style={{ margin: "10px 0" }}>
      <div className="ai-code-header">
        <span>{lang}</span>
        <button
          className="menu-btn"
          style={{ fontSize: 11, padding: "2px 7px", display: "inline-flex", alignItems: "center", gap: 4 }}
          onClick={() => {
            navigator.clipboard.writeText(content);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check size={11} /> : <Copy size={11} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="ai-code-pre">{content}</pre>
    </div>
  );
}

export function CodexMode() {
  const {
    workspaceRoot,
    localSessions,
    activeSessionId,
    activeSessionTitle,
    aiMessages,
    aiLoading,
    aiMode,
    aiConfig,
    setAiMode,
    setActiveAiProfile,
    sendChatMessage,
    clearChat,
    openImportedSession,
    deleteSession,
    openWorkspaceFolder,
    setSettingsOpen,
    setAppMode,
  } = useIdeStore();

  const [prompt, setPrompt] = useState("");
  const [filter, setFilter] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [aiMessages, aiLoading]);

  const folderName = workspaceRoot
    ? workspaceRoot.split(/[/\\]/).filter(Boolean).pop()
    : "No project";

  const filteredSessions = localSessions.filter(
    (s) =>
      s.title.toLowerCase().includes(filter.toLowerCase()) ||
      (s.projectName || "General").toLowerCase().includes(filter.toLowerCase()) ||
      s.agent.toLowerCase().includes(filter.toLowerCase())
  );

  // Group sessions by project folder name
  const groupedByProject = filteredSessions.reduce<Record<string, typeof filteredSessions>>(
    (acc, sess) => {
      const key = sess.projectName || "General";
      if (!acc[key]) acc[key] = [];
      acc[key].push(sess);
      return acc;
    },
    {}
  );
  const projectNames = Object.keys(groupedByProject).sort();

  const handleSend = async () => {
    const text = prompt.trim();
    if (!text || aiLoading) return;
    setPrompt("");
    await sendChatMessage(text, true);
  };

  return (
    <div className="codex-shell">
      {/* Left Sessions Sidebar */}
      <aside className="codex-sidebar">
        <button className="codex-new-btn" onClick={() => clearChat()}>
          <Plus size={14} />
          <span>New Thread</span>
        </button>

        <input
          className="dark-input"
          placeholder="Search threads..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />

        <div className="codex-session-list">
          {projectNames.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--text-muted)", padding: "12px 6px" }}>
              No saved threads yet. Start a conversation on the right.
            </div>
          ) : (
            projectNames.map((proj) => (
              <div key={proj} style={{ marginBottom: 10 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 6px",
                    fontSize: 10.5,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "var(--text-muted)",
                  }}
                >
                  <Folder size={11} color="var(--accent-blue)" />
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {proj}
                  </span>
                  <span style={{ fontSize: 10, opacity: 0.7 }}>
                    {groupedByProject[proj].length}
                  </span>
                </div>
                {groupedByProject[proj].map((sess) => {
                  const active = activeSessionId === sess.id;
                  return (
                    <div
                      key={sess.id}
                      className={`codex-session-item ${active ? "active" : ""}`}
                      onClick={() => openImportedSession(sess.path)}
                    >
                      <AgentBadgeIcon agent={sess.agent} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="codex-session-title">{sess.title}</div>
                        <div className="codex-session-meta">
                          {proj} · {sess.messageCount} msgs · {sess.updatedAt}
                        </div>
                      </div>
                      <button
                        className="tab-close"
                        style={{ width: 18, height: 18 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSession(sess.path);
                        }}
                        title="Delete thread"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="codex-sidebar-footer">
          <button
            className="secondary-btn"
            style={{ width: "100%", justifyContent: "flex-start" }}
            onClick={() => openWorkspaceFolder()}
          >
            <FolderOpen size={13} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {folderName}
            </span>
          </button>
          <button
            className="secondary-btn"
            style={{ width: "100%", justifyContent: "flex-start" }}
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={13} />
            <span>Backends, ACP & Themes</span>
          </button>
        </div>
      </aside>

      {/* Right Main Chat Area */}
      <section className="codex-main">
        <header className="codex-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            <Sparkles size={14} color="var(--accent-blue)" />
            <span
              style={{
                fontWeight: 600,
                fontSize: 13,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {activeSessionTitle}
            </span>
            <span className="badge badge-api">{folderName}</span>
          </div>
          <button
            className="secondary-btn"
            onClick={() => setAppMode("ide")}
            title="Switch back to IDE Mode (Ctrl+Shift+M)"
          >
            <Code2 size={13} /> Open in IDE
          </button>
        </header>

        <div className="codex-messages-wrap">
          {aiMessages.length === 0 ? (
            <div className="codex-empty">
              <RacoreLogo size={42} />
              <h2 style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>
                What are we building today?
              </h2>
              <p style={{ fontSize: 13, color: "var(--text-muted)", maxWidth: 420, textAlign: "center" }}>
                Work in focused ROLX chat mode with your project context, or switch instantly to the full Cursor-style IDE anytime.
              </p>
            </div>
          ) : (
            <div className="codex-messages">
              {aiMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={msg.role === "user" ? "codex-msg-user" : "codex-msg-assistant"}
                  style={msg.isError ? { color: "#f48771" } : undefined}
                >
                  {msg.role === "assistant" && msg.backendLabel && (
                    <div className="ai-msg-meta" style={{ marginBottom: 6 }}>
                      <ProviderIcon name={msg.backendLabel} size={14} />
                      <span>{msg.backendLabel}</span>
                      <span>· {msg.createdAt}</span>
                    </div>
                  )}
                  {msg.role === "assistant" && <StreamDetails msg={msg} />}
                  {msg.role === "user" ? (
                    <div dir="auto" style={{ whiteSpace: "pre-wrap", textAlign: "start" }}>{msg.content}</div>
                  ) : (
                    <MarkdownRenderer content={msg.content} />
                  )}
                </div>
              ))}
              {aiLoading && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "var(--text-muted)", fontSize: 13 }}>
                  <Loader2 size={14} className="spin" /> Working on it...
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="codex-composer-wrap">
          <div className="codex-composer">
            <textarea
              className="ai-textarea"
              style={{ minHeight: 64, fontSize: 13.5 }}
              placeholder="Ask ROLX to build a feature, explain code, or plan changes... (Enter to send)"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <div className="ai-composer-footer">
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <select
                  className="ai-pill-select"
                  value={aiMode}
                  onChange={(e) => setAiMode(e.target.value as AiMode)}
                >
                  <option value="agent">Agent</option>
                  <option value="ask">Ask</option>
                  <option value="plan">Plan</option>
                </select>
                <select
                  className="ai-pill-select"
                  style={{ maxWidth: 220 }}
                  value={aiConfig.activeProfileId}
                  onChange={(e) => setActiveAiProfile(e.target.value)}
                >
                  {aiConfig.profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.kind.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <button
                className="send-btn"
                style={{ width: 30, height: 30 }}
                onClick={handleSend}
                disabled={aiLoading || !prompt.trim()}
              >
                <ArrowUp size={16} strokeWidth={2.2} />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
