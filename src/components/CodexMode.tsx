import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Plus,
  Trash2,
  FolderOpen,
  Settings,
  Sparkles,
  Code2,
  Loader2,
  Folder,
  ChevronDown,
  ChevronRight,
  Pencil,
  Clock,
  ArrowDownAZ,
} from "lucide-react";
import { AgentBadgeIcon, ProviderIcon, RacoreLogo } from "../lib/icons";
import { useIdeStore } from "../store/useIdeStore";
import type { AiMode, ImportedSessionSummary } from "../types/ide";
import { StreamDetails } from "./StreamDetails";
import { MarkdownRenderer } from "./MarkdownRenderer";

type GroupByMode = "project" | "ai" | "time" | "name";
type SortByMode = "newest" | "name" | "messages";

function getTimeBucket(updatedAt: string): string {
  // updatedAt format: "YYYY-MM-DD HH:MM"
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const datePart = (updatedAt || "").slice(0, 10);
  if (datePart === iso(today)) return "Today";
  const yest = new Date(today.getTime() - 86400000);
  if (datePart === iso(yest)) return "Yesterday";
  const weekAgo = new Date(today.getTime() - 7 * 86400000);
  if (datePart >= iso(weekAgo)) return "Last 7 Days";
  return "Older";
}

function getGroupKey(sess: ImportedSessionSummary, groupBy: GroupByMode): string {
  if (groupBy === "ai") return (sess.agent || "AI").toUpperCase();
  if (groupBy === "time") return getTimeBucket(sess.updatedAt);
  if (groupBy === "name") {
    const first = (sess.title || "#").trim().charAt(0).toUpperCase();
    return /[A-Z0-9\u0600-\u06FF]/.test(first) ? first : "#";
  }
  return sess.projectName || "General";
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
    renameSession,
    deleteSession,
    openWorkspaceFolder,
    setSettingsOpen,
    setAppMode,
  } = useIdeStore();

  const [prompt, setPrompt] = useState("");
  const [filter, setFilter] = useState("");
  const [groupBy, setGroupBy] = useState<GroupByMode>(
    () => (localStorage.getItem("rolx_group_by") as GroupByMode) || "project"
  );
  const [sortBy, setSortBy] = useState<SortByMode>(
    () => (localStorage.getItem("rolx_sort_by") as SortByMode) || "newest"
  );
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [editingPath, setEditingPath] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingHeader, setEditingHeader] = useState(false);
  const [headerDraft, setHeaderDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [aiMessages, aiLoading]);

  const folderName = workspaceRoot
    ? workspaceRoot.split(/[/\\]/).filter(Boolean).pop()
    : "No project";

  const activeSessionObj = localSessions.find((s) => s.id === activeSessionId);

  const grouped = useMemo(() => {
    const q = filter.toLowerCase().trim();
    const filtered = localSessions.filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        (s.projectName || "General").toLowerCase().includes(q) ||
        s.agent.toLowerCase().includes(q)
    );

    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === "name") return a.title.localeCompare(b.title);
      if (sortBy === "messages") return b.messageCount - a.messageCount;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    const map: Record<string, ImportedSessionSummary[]> = {};
    for (const sess of sorted) {
      const key = getGroupKey(sess, groupBy);
      if (!map[key]) map[key] = [];
      map[key].push(sess);
    }

    const keys = Object.keys(map);
    if (groupBy === "time") {
      const order = ["Today", "Yesterday", "Last 7 Days", "Older"];
      keys.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    } else {
      keys.sort((a, b) => a.localeCompare(b));
    }
    return { map, keys };
  }, [localSessions, filter, groupBy, sortBy]);

  const handleSend = async () => {
    const text = prompt.trim();
    if (!text || aiLoading) return;
    setPrompt("");
    await sendChatMessage(text, true);
  };

  const commitRename = async () => {
    if (editingPath && editingTitle.trim()) {
      await renameSession(editingPath, editingTitle.trim());
    }
    setEditingPath(null);
    setEditingTitle("");
  };

  const commitHeaderRename = async () => {
    if (activeSessionObj && headerDraft.trim()) {
      await renameSession(activeSessionObj.path, headerDraft.trim());
    }
    setEditingHeader(false);
  };

  const toggleGroup = (key: string) => {
    setCollapsed((c) => ({ ...c, [key]: !c[key] }));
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

        {/* Group By & Sort Controls */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
          <select
            className="ai-pill-select"
            style={{ maxWidth: "none", fontSize: 10.5 }}
            value={groupBy}
            onChange={(e) => {
              const v = e.target.value as GroupByMode;
              setGroupBy(v);
              localStorage.setItem("rolx_group_by", v);
            }}
            title="Group sessions by"
          >
            <option value="project">Group: Project</option>
            <option value="ai">Group: AI</option>
            <option value="time">Group: Time</option>
            <option value="name">Group: Name</option>
          </select>

          <select
            className="ai-pill-select"
            style={{ maxWidth: "none", fontSize: 10.5 }}
            value={sortBy}
            onChange={(e) => {
              const v = e.target.value as SortByMode;
              setSortBy(v);
              localStorage.setItem("rolx_sort_by", v);
            }}
            title="Sort sessions"
          >
            <option value="newest">Sort: Newest</option>
            <option value="name">Sort: A–Z</option>
            <option value="messages">Sort: Msgs</option>
          </select>
        </div>

        {/* Collapsible Grouped Dropdown List */}
        <div className="codex-session-list">
          {grouped.keys.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--text-muted)", padding: "12px 6px" }}>
              No saved threads yet. Start a conversation on the right.
            </div>
          ) : (
            grouped.keys.map((key) => {
              const isOpen = !collapsed[key];
              const items = grouped.map[key];
              return (
                <div key={key} style={{ marginBottom: 6 }}>
                  {/* Collapsible Folder Header */}
                  <button
                    onClick={() => toggleGroup(key)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "5px 6px",
                      borderRadius: 5,
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.03em",
                      color: "var(--text-secondary)",
                      textAlign: "left",
                    }}
                    className="tree-row"
                  >
                    {isOpen ? (
                      <ChevronDown size={13} color="var(--text-muted)" />
                    ) : (
                      <ChevronRight size={13} color="var(--text-muted)" />
                    )}
                    {groupBy === "project" && <Folder size={13} color="var(--accent-blue)" />}
                    {groupBy === "ai" && <ProviderIcon name={key} size={13} />}
                    {groupBy === "time" && <Clock size={12} color="#4ec9b0" />}
                    {groupBy === "name" && <ArrowDownAZ size={13} color="#dcdcaa" />}
                    <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {key}
                    </span>
                    <span className="badge badge-api" style={{ fontSize: 9.5 }}>
                      {items.length}
                    </span>
                  </button>

                  {/* Group Items */}
                  {isOpen && (
                    <div style={{ paddingLeft: 8, display: "flex", flexDirection: "column", gap: 2, marginTop: 2 }}>
                      {items.map((sess) => {
                        const active = activeSessionId === sess.id;
                        const isEditing = editingPath === sess.path;

                        return (
                          <div
                            key={sess.id}
                            className={`codex-session-item ${active ? "active" : ""}`}
                            onClick={() => !isEditing && openImportedSession(sess.path)}
                          >
                            <div style={{ display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                              <AgentBadgeIcon agent="racore" />
                              <ProviderIcon name={sess.agent} size={14} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              {isEditing ? (
                                <input
                                  autoFocus
                                  dir="auto"
                                  className="dark-input"
                                  style={{ padding: "2px 6px", fontSize: 12 }}
                                  value={editingTitle}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => setEditingTitle(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") commitRename();
                                    if (e.key === "Escape") setEditingPath(null);
                                  }}
                                  onBlur={commitRename}
                                />
                              ) : (
                                <>
                                  <div className="codex-session-title" dir="auto">
                                    {sess.title}
                                  </div>
                                  <div className="codex-session-meta">
                                    {sess.messageCount} msgs · {sess.updatedAt}
                                  </div>
                                </>
                              )}
                            </div>
                            {!isEditing && (
                              <div style={{ display: "flex", gap: 2 }}>
                                <button
                                  className="tab-close"
                                  style={{ width: 17, height: 17 }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingPath(sess.path);
                                    setEditingTitle(sess.title);
                                  }}
                                  title="Rename thread"
                                >
                                  <Pencil size={10} />
                                </button>
                                <button
                                  className="tab-close"
                                  style={{ width: 17, height: 17 }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteSession(sess.path);
                                  }}
                                  title="Delete thread"
                                >
                                  <Trash2 size={10} />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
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
          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, flex: 1 }}>
            <Sparkles size={14} color="var(--accent-blue)" />
            {editingHeader ? (
              <input
                autoFocus
                dir="auto"
                className="dark-input"
                style={{ maxWidth: 340, padding: "2px 8px", fontSize: 13 }}
                value={headerDraft}
                onChange={(e) => setHeaderDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitHeaderRename();
                  if (e.key === "Escape") setEditingHeader(false);
                }}
                onBlur={commitHeaderRename}
              />
            ) : (
              <button
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontWeight: 600,
                  fontSize: 13,
                  color: "var(--text-primary)",
                  overflow: "hidden",
                }}
                onClick={() => {
                  if (!activeSessionObj) return;
                  setHeaderDraft(activeSessionTitle);
                  setEditingHeader(true);
                }}
                title={activeSessionObj ? "Click to rename thread" : undefined}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {activeSessionTitle}
                </span>
                {activeSessionObj && <Pencil size={11} color="var(--text-muted)" />}
              </button>
            )}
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
              dir="auto"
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
