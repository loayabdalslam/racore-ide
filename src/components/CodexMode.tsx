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
  Pin,
  Globe,
  RotateCw,
  ExternalLink,
  X,
  Layers,
  ArrowUpDown,
  Brain,
} from "lucide-react";
import { AgentBadgeIcon, ProviderIcon, RacoreLogo } from "../lib/icons";
import { useIdeStore } from "../store/useIdeStore";
import type { AiMode, ImportedSessionSummary, ThinkingLevel } from "../types/ide";
import { StreamDetails } from "./StreamDetails";
import { MarkdownRenderer } from "./MarkdownRenderer";

type GroupByMode = "project" | "ai" | "time" | "name";
type SortByMode = "newest" | "name" | "messages";

function getTimeBucket(updatedAt: string): string {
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
    providerModels,
    fetchModelsForProfile,
    updateAiProfile,
    pinnedProjects,
    togglePinProject,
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

  // Built-in Live Browser Preview state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("http://localhost:1420");
  const [previewInput, setPreviewInput] = useState("http://localhost:1420");
  const [iframeKey, setIframeKey] = useState(0);
  const [fetchingModels, setFetchingModels] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (aiConfig.activeProfileId && !providerModels[aiConfig.activeProfileId]) {
      fetchModelsForProfile(aiConfig.activeProfileId).catch(() => {});
    }
  }, [aiConfig.activeProfileId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [aiMessages, aiLoading]);

  const folderName = workspaceRoot
    ? workspaceRoot.split(/[/\\]/).filter(Boolean).pop() || "Project"
    : "No project";

  const activeSessionObj = localSessions.find((s) => s.id === activeSessionId);
  const activeProfile =
    aiConfig.profiles.find((p) => p.id === aiConfig.activeProfileId) ??
    aiConfig.profiles[0];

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
    } else if (groupBy === "project") {
      keys.sort((a, b) => {
        const ap = pinnedProjects.includes(a) ? 0 : 1;
        const bp = pinnedProjects.includes(b) ? 0 : 1;
        if (ap !== bp) return ap - bp;
        return a.localeCompare(b);
      });
    } else {
      keys.sort((a, b) => a.localeCompare(b));
    }
    return { map, keys };
  }, [localSessions, filter, groupBy, sortBy, pinnedProjects]);

  const allProjects = useMemo(() => {
    const set = new Set<string>();
    if (folderName !== "No project") set.add(folderName);
    for (const s of localSessions) {
      if (s.projectName) set.add(s.projectName);
    }
    for (const p of pinnedProjects) set.add(p);
    return Array.from(set);
  }, [folderName, localSessions, pinnedProjects]);

  const pinnedList = allProjects.filter((p) => pinnedProjects.includes(p));
  const regularProjects = allProjects.filter((p) => !pinnedProjects.includes(p));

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

  const navigatePreview = () => {
    let url = previewInput.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      url = `http://${url}`;
    }
    setPreviewUrl(url);
    setPreviewInput(url);
    setIframeKey((k) => k + 1);
  };

  return (
    <div className="codex-shell">
      {/* Left Sidebar: Pinned Projects, Projects, Redesigned Controls, Grouped Sessions */}
      <aside className="codex-sidebar">
        <button className="codex-new-btn" onClick={() => clearChat()}>
          <Plus size={14} />
          <span>New Thread</span>
        </button>

        {/* Pinned Projects & Projects Strip */}
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {pinnedList.length > 0 && (
            <>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--text-muted)",
                  padding: "2px 4px",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Pin size={10} color="var(--accent-blue)" /> Pinned Projects
              </div>
              {pinnedList.map((proj) => (
                <div
                  key={`pin-${proj}`}
                  className="codex-session-item"
                  style={{ padding: "5px 7px", background: "var(--bg-hover)" }}
                  onClick={() => setFilter(filter === proj ? "" : proj)}
                >
                  <Folder size={13} color="var(--accent-blue)" />
                  <span style={{ flex: 1, fontSize: 12, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {proj}
                  </span>
                  <button
                    className="icon-btn"
                    style={{ width: 18, height: 18, color: "var(--accent-blue)" }}
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePinProject(proj);
                    }}
                    title="Unpin project"
                  >
                    <Pin size={11} />
                  </button>
                </div>
              ))}
            </>
          )}

          {regularProjects.length > 0 && (
            <>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--text-muted)",
                  padding: "4px 4px 2px",
                }}
              >
                Projects
              </div>
              {regularProjects.slice(0, 4).map((proj) => (
                <div
                  key={`proj-${proj}`}
                  className="codex-session-item"
                  style={{ padding: "4px 7px" }}
                  onClick={() => setFilter(filter === proj ? "" : proj)}
                >
                  <Folder size={12} color="var(--text-muted)" />
                  <span style={{ flex: 1, fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {proj}
                  </span>
                  <button
                    className="tab-close"
                    style={{ width: 18, height: 18 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePinProject(proj);
                    }}
                    title="Pin project"
                  >
                    <Pin size={10} />
                  </button>
                </div>
              ))}
            </>
          )}
        </div>

        <input
          className="dark-input"
          placeholder="Search threads..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />

        {/* Redesigned sleek Group By & Sort bar */}
        <div className="rolx-toolbar-row">
          <div className="rolx-select-box" title="Group sessions by">
            <Layers size={12} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            <select
              className="rolx-select"
              value={groupBy}
              onChange={(e) => {
                const v = e.target.value as GroupByMode;
                setGroupBy(v);
                localStorage.setItem("rolx_group_by", v);
              }}
            >
              <option value="project">Project</option>
              <option value="ai">AI</option>
              <option value="time">Time</option>
              <option value="name">Name</option>
            </select>
          </div>

          <div className="rolx-select-box" title="Sort sessions">
            <ArrowUpDown size={12} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            <select
              className="rolx-select"
              value={sortBy}
              onChange={(e) => {
                const v = e.target.value as SortByMode;
                setSortBy(v);
                localStorage.setItem("rolx_sort_by", v);
              }}
            >
              <option value="newest">Newest</option>
              <option value="name">A–Z</option>
              <option value="messages">Msgs</option>
            </select>
          </div>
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
            <span>Models, ACP & Themes</span>
          </button>
        </div>
      </aside>

      {/* Main Chat Area */}
      <section className="codex-main">
        <header className="codex-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, flex: 1 }}>
            <Sparkles size={14} color="var(--accent-blue)" />
            {editingHeader ? (
              <input
                autoFocus
                dir="auto"
                className="dark-input"
                style={{ maxWidth: 320, padding: "2px 8px", fontSize: 13 }}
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

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              className={previewOpen ? "primary-btn" : "secondary-btn"}
              style={{ padding: "4px 10px", fontSize: 11.5 }}
              onClick={() => setPreviewOpen((v) => !v)}
              title="Toggle Built-in Browser Preview"
            >
              <Globe size={13} /> Preview
            </button>
            <button
              className="secondary-btn"
              style={{ padding: "4px 10px", fontSize: 11.5 }}
              onClick={() => setAppMode("ide")}
              title="Switch back to IDE Mode (Ctrl+Shift+M)"
            >
              <Code2 size={13} /> IDE
            </button>
          </div>
        </header>

        <div className="codex-messages-wrap">
          {aiMessages.length === 0 ? (
            <div className="codex-empty">
              <RacoreLogo size={42} />
              <h2 style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>
                What are we building today?
              </h2>
              <p style={{ fontSize: 13, color: "var(--text-muted)", maxWidth: 420, textAlign: "center" }}>
                Work in focused ROLX chat mode with live browser preview, or switch instantly to the full Cursor-style IDE anytime.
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
                      <span style={{ fontWeight: 500, color: "var(--text-secondary)" }}>
                        {msg.backendLabel}
                      </span>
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
              style={{ minHeight: 62, fontSize: 13.5 }}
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
                <div className="rolx-select-box" style={{ padding: "3px 8px" }}>
                  <select
                    className="rolx-select"
                    value={aiMode}
                    onChange={(e) => setAiMode(e.target.value as AiMode)}
                  >
                    <option value="agent">Agent</option>
                    <option value="ask">Ask</option>
                    <option value="plan">Plan</option>
                  </select>
                </div>

                <div className="rolx-select-box" style={{ padding: "3px 8px", maxWidth: 220 }}>
                  <ProviderIcon
                    name={`${activeProfile?.name ?? ""} ${activeProfile?.model ?? ""} ${activeProfile?.command ?? ""}`}
                    size={13}
                  />
                  <select
                    className="rolx-select"
                    value={aiConfig.activeProfileId}
                    onChange={(e) => setActiveAiProfile(e.target.value)}
                    title="Select Provider"
                  >
                    {aiConfig.profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.kind.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Dynamic Model Picker + Live Fetch Button */}
                {activeProfile && (
                  <>
                    <div className="rolx-select-box" style={{ padding: "3px 8px", maxWidth: 220 }}>
                      <select
                        className="rolx-select"
                        value={activeProfile.model}
                        onChange={(e) =>
                          updateAiProfile({ ...activeProfile, model: e.target.value })
                        }
                        title="Select Model"
                      >
                        {Array.from(
                          new Set([
                            activeProfile.model,
                            ...(providerModels[activeProfile.id] ?? []),
                          ])
                        )
                          .filter(Boolean)
                          .map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                      </select>
                      <button
                        className="icon-btn"
                        style={{ width: 18, height: 18 }}
                        onClick={async () => {
                          setFetchingModels(true);
                          await fetchModelsForProfile(activeProfile.id).catch(() => {});
                          setFetchingModels(false);
                        }}
                        title="Fetch all available models from provider"
                      >
                        <RotateCw size={11} className={fetchingModels ? "spin" : ""} />
                      </button>
                    </div>

                    {/* Thinking Level Picker */}
                    <div className="rolx-select-box" style={{ padding: "3px 8px" }} title="Thinking / Reasoning Level">
                      <Brain size={12} color="#c586c0" style={{ flexShrink: 0 }} />
                      <select
                        className="rolx-select"
                        value={activeProfile.thinkingLevel ?? "medium"}
                        onChange={(e) =>
                          updateAiProfile({
                            ...activeProfile,
                            thinkingLevel: e.target.value as ThinkingLevel,
                          })
                        }
                      >
                        <option value="off">Off</option>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="xhigh">XHigh</option>
                      </select>
                    </div>
                  </>
                )}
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

      {/* Built-in Live Browser Preview Split Pane */}
      {previewOpen && (
        <aside className="rolx-preview-pane">
          <div className="rolx-preview-bar">
            <button
              className="icon-btn"
              onClick={() => setIframeKey((k) => k + 1)}
              title="Reload Preview"
            >
              <RotateCw size={13} />
            </button>
            <input
              className="dark-input"
              style={{ flex: 1, padding: "4px 8px", fontSize: 11.5, fontFamily: "var(--font-mono)" }}
              value={previewInput}
              onChange={(e) => setPreviewInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && navigatePreview()}
              placeholder="http://localhost:3000"
            />
            <a
              className="icon-btn"
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              title="Open in External Browser"
            >
              <ExternalLink size={13} />
            </a>
            <button
              className="icon-btn"
              onClick={() => setPreviewOpen(false)}
              title="Close Preview"
            >
              <X size={14} />
            </button>
          </div>
          <iframe
            key={iframeKey}
            title="ROLX Live Preview"
            src={previewUrl}
            style={{
              flex: 1,
              width: "100%",
              border: "none",
              background: "#ffffff",
            }}
          />
        </aside>
      )}
    </div>
  );
}
