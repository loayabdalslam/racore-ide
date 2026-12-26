import { useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  FilePlus,
  FolderPlus,
  RefreshCw,
  FolderOpen,
  Trash2,
  CheckCircle2,
  Circle,
  Settings,
  Download,
  Check,
} from "lucide-react";
import { AgentBadgeIcon, FileIcon } from "../lib/icons";
import { searchInWorkspace } from "../lib/tauri";
import { useIdeStore } from "../store/useIdeStore";
import type { FileNode, SearchMatch } from "../types/ide";

function TreeItem({ node, depth }: { node: FileNode; depth: number }) {
  const [expanded, setExpanded] = useState(depth < 1);
  const { openFile, activeTabPath, deleteEntry, liveChanges } = useIdeStore();

  const isSelected = activeTabPath === node.path;
  const recentlyChanged = liveChanges.some((c) => c.path === node.path);

  return (
    <div>
      <div
        className={`tree-row ${isSelected ? "selected" : ""}`}
        style={{ paddingLeft: 10 + depth * 12 }}
        onClick={() => {
          if (node.isDir) {
            setExpanded((e) => !e);
          } else {
            openFile(node.path, node.name);
          }
        }}
        title={node.path}
      >
        {node.isDir ? (
          expanded ? (
            <ChevronDown size={13} color="#7c7c7c" style={{ flexShrink: 0 }} />
          ) : (
            <ChevronRight size={13} color="#7c7c7c" style={{ flexShrink: 0 }} />
          )
        ) : (
          <span style={{ width: 13, flexShrink: 0 }} />
        )}
        {!node.isDir && <FileIcon name={node.name} size={14} />}
        <span
          className="tree-row-name"
          style={{
            flex: 1,
            color: recentlyChanged ? "#4ec9b0" : undefined,
          }}
        >
          {node.name}
        </span>
        {recentlyChanged && !node.isDir && (
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "#4ec9b0",
              flexShrink: 0,
            }}
            title="Recently written"
          />
        )}
        <button
          className="tab-close"
          style={{ width: 16, height: 16 }}
          onClick={(e) => {
            e.stopPropagation();
            if (confirm(`Delete ${node.name}?`)) {
              deleteEntry(node.path);
            }
          }}
          title="Delete"
        >
          <Trash2 size={11} />
        </button>
      </div>
      {node.isDir &&
        expanded &&
        node.children?.map((child) => (
          <TreeItem key={child.path} node={child} depth={depth + 1} />
        ))}
    </div>
  );
}

export function Sidebar() {
  const {
    workspaceRoot,
    fileTree,
    sidebarView,
    gitSummary,
    aiConfig,
    detectedCliAgents,
    localSessions,
    skills,
    refreshWorkspace,
    openWorkspaceFolder,
    createEntry,
    openFile,
    setActiveAiProfile,
    setSettingsOpen,
    refreshCliAgents,
    scanSessions,
    openImportedSession,
    deleteSession,
    refreshSkills,
    installSkill,
  } = useIdeStore();

  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState<"file" | "folder" | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [sessionFilter, setSessionFilter] = useState("");
  const [skillFilter, setSkillFilter] = useState("");

  const folderName = workspaceRoot
    ? workspaceRoot.split(/[/\\]/).filter(Boolean).pop()
    : "NO FOLDER";

  const handleCreate = async () => {
    if (!newName.trim() || !workspaceRoot || !creating) return;
    await createEntry(workspaceRoot, newName.trim(), creating === "folder");
    setNewName("");
    setCreating(null);
  };

  const handleSearch = async () => {
    if (!workspaceRoot || !searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    const matches = await searchInWorkspace(workspaceRoot, searchQuery, false);
    setSearchResults(matches);
    setSearching(false);
  };

  const filteredSessions = localSessions.filter(
    (s) =>
      s.title.toLowerCase().includes(sessionFilter.toLowerCase()) ||
      s.agent.toLowerCase().includes(sessionFilter.toLowerCase())
  );

  const filteredSkills = skills.filter(
    (s) =>
      s.name.toLowerCase().includes(skillFilter.toLowerCase()) ||
      s.description.toLowerCase().includes(skillFilter.toLowerCase())
  );

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <span>
          {sidebarView === "explorer" && "Explorer"}
          {sidebarView === "search" && "Search"}
          {sidebarView === "git" && "Source Control"}
          {sidebarView === "sessions" && "AI Sessions"}
          {sidebarView === "agents" && "AI Agents"}
          {sidebarView === "skills" && "Skills Market"}
        </span>
        {sidebarView === "explorer" && (
          <div className="sidebar-actions">
            <button
              className="icon-btn"
              onClick={() => setCreating("file")}
              title="New File"
            >
              <FilePlus size={14} />
            </button>
            <button
              className="icon-btn"
              onClick={() => setCreating("folder")}
              title="New Folder"
            >
              <FolderPlus size={14} />
            </button>
            <button
              className="icon-btn"
              onClick={() => refreshWorkspace()}
              title="Refresh Explorer"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        )}
        {sidebarView === "sessions" && (
          <button
            className="icon-btn"
            onClick={() => scanSessions()}
            title="Re-scan system sessions"
          >
            <RefreshCw size={13} />
          </button>
        )}
        {sidebarView === "skills" && (
          <button
            className="icon-btn"
            onClick={() => refreshSkills()}
            title="Refresh skills"
          >
            <RefreshCw size={13} />
          </button>
        )}
        {sidebarView === "agents" && (
          <div className="sidebar-actions">
            <button
              className="icon-btn"
              onClick={() => refreshCliAgents()}
              title="Re-scan CLI agents"
            >
              <RefreshCw size={13} />
            </button>
            <button
              className="icon-btn"
              onClick={() => setSettingsOpen(true)}
              title="Configure AI Backends"
            >
              <Settings size={13} />
            </button>
          </div>
        )}
      </div>

      <div className="sidebar-content">
        {sidebarView === "explorer" && (
          <>
            {!workspaceRoot ? (
              <div className="sidebar-empty">
                <p>No folder opened yet.</p>
                <button
                  className="primary-btn"
                  onClick={() => openWorkspaceFolder()}
                >
                  <FolderOpen size={14} /> Open Folder
                </button>
              </div>
            ) : (
              <>
                <div className="workspace-section-header">
                  <ChevronDown size={13} />
                  <span>{folderName}</span>
                </div>
                {creating && (
                  <div style={{ padding: "4px 10px" }}>
                    <input
                      autoFocus
                      className="dark-input"
                      placeholder={
                        creating === "file" ? "filename.ts" : "folder-name"
                      }
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleCreate();
                        if (e.key === "Escape") {
                          setCreating(null);
                          setNewName("");
                        }
                      }}
                      onBlur={() => setCreating(null)}
                    />
                  </div>
                )}
                {fileTree.map((node) => (
                  <TreeItem key={node.path} node={node} depth={0} />
                ))}
              </>
            )}
          </>
        )}

        {sidebarView === "search" && (
          <>
            <div className="search-box-wrap">
              <input
                className="dark-input"
                placeholder="Search in workspace..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              />
              <button className="secondary-btn" onClick={handleSearch}>
                {searching ? "Searching..." : "Search"}
              </button>
            </div>
            {searchResults.map((m, idx) => (
              <div
                key={`${m.path}:${m.line}:${idx}`}
                className="search-result-item"
                onClick={() => openFile(m.path)}
              >
                <div className="search-result-file">
                  <span>{m.relativePath}</span>
                  <span style={{ color: "var(--text-muted)" }}>:{m.line}</span>
                </div>
                <div className="search-result-line">{m.preview}</div>
              </div>
            ))}
          </>
        )}

        {sidebarView === "git" && (
          <div style={{ padding: "8px 12px" }}>
            {!gitSummary.isRepo ? (
              <div className="sidebar-empty" style={{ padding: "8px 0" }}>
                Not a git repository.
              </div>
            ) : (
              <>
                <div
                  style={{
                    fontSize: 11.5,
                    color: "var(--text-secondary)",
                    marginBottom: 10,
                  }}
                >
                  Branch:{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {gitSummary.branch}
                  </strong>
                </div>
                {gitSummary.changes.length === 0 ? (
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Working tree clean.
                  </div>
                ) : (
                  gitSummary.changes.map((c) => (
                    <div
                      key={c.path}
                      className="tree-row"
                      style={{ paddingLeft: 4 }}
                    >
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          width: 18,
                          color:
                            c.status.includes("?")
                              ? "#4ec9b0"
                              : c.status.includes("D")
                                ? "#f14c4c"
                                : "#dcdcaa",
                        }}
                      >
                        {c.status}
                      </span>
                      <span className="tree-row-name">{c.path}</span>
                    </div>
                  ))
                )}
              </>
            )}
          </div>
        )}

        {sidebarView === "sessions" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div className="search-box-wrap">
              <input
                className="dark-input"
                placeholder="Filter Claude, Codex, Antigravity, Goose..."
                value={sessionFilter}
                onChange={(e) => setSessionFilter(e.target.value)}
              />
            </div>
            {filteredSessions.length === 0 ? (
              <div className="sidebar-empty">
                No local agent sessions detected yet. Click refresh to scan
                Claude, Codex, Antigravity, Goose & Racore++.
              </div>
            ) : (
              filteredSessions.map((sess) => (
                <div
                  key={sess.id}
                  className="search-result-item"
                  style={{ display: "flex", gap: 8, alignItems: "flex-start" }}
                  onClick={() => openImportedSession(sess.path)}
                >
                  <AgentBadgeIcon agent={sess.agent} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="search-result-file">
                      <span
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {sess.title}
                      </span>
                      {sess.agent === "racore" && (
                        <button
                          className="icon-btn"
                          style={{ width: 16, height: 16 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSession(sess.path);
                          }}
                          title="Delete saved session"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                    <div className="search-result-line">
                      {sess.messageCount} msgs · {sess.updatedAt}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {sidebarView === "skills" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div className="search-box-wrap">
              <input
                className="dark-input"
                placeholder="Search skills marketplace..."
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
              />
            </div>
            {filteredSkills.length === 0 ? (
              <div className="sidebar-empty">
                No skills found in ~/.agents/skills or ~/.gemini/config/skills.
              </div>
            ) : (
              filteredSkills.map((skill) => (
                <div
                  key={skill.id}
                  className="search-result-item"
                  style={{ display: "flex", flexDirection: "column", gap: 5 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <strong style={{ fontSize: 12, color: "var(--text-primary)" }}>
                      {skill.name}
                    </strong>
                    <span className="badge badge-api">{skill.source}</span>
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: "var(--text-muted)",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {skill.description}
                  </div>
                  <button
                    className={skill.installedInProject ? "secondary-btn" : "primary-btn"}
                    style={{ padding: "3px 8px", fontSize: 11, alignSelf: "flex-start" }}
                    onClick={() => installSkill(skill)}
                    disabled={skill.installedInProject}
                  >
                    {skill.installedInProject ? (
                      <>
                        <Check size={11} /> Installed in Project
                      </>
                    ) : (
                      <>
                        <Download size={11} /> Add to Project
                      </>
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {sidebarView === "agents" && (
          <div style={{ padding: "8px 10px", display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  color: "var(--text-muted)",
                  marginBottom: 6,
                  letterSpacing: "0.05em",
                }}
              >
                Configured Backends
              </div>
              {aiConfig.profiles.map((p) => {
                const active = p.id === aiConfig.activeProfileId;
                return (
                  <div
                    key={p.id}
                    className={`tree-row ${active ? "selected" : ""}`}
                    style={{
                      paddingLeft: 8,
                      justifyContent: "space-between",
                      borderRadius: 5,
                      height: 28,
                    }}
                    onClick={() => setActiveAiProfile(p.id)}
                  >
                    <span className="tree-row-name">{p.name}</span>
                    <span className={`badge badge-${p.kind}`}>{p.kind}</span>
                  </div>
                );
              })}
            </div>

            <div>
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  color: "var(--text-muted)",
                  marginBottom: 6,
                  letterSpacing: "0.05em",
                }}
              >
                Local CLI Tools
              </div>
              {detectedCliAgents.map((c) => (
                <div
                  key={c.id}
                  className="tree-row"
                  style={{ paddingLeft: 6, height: 24 }}
                >
                  {c.installed ? (
                    <CheckCircle2 size={12} color="#4ec9b0" />
                  ) : (
                    <Circle size={12} color="#555" />
                  )}
                  <span className="tree-row-name">{c.label}</span>
                </div>
              ))}
            </div>

            <button
              className="secondary-btn"
              onClick={() => setSettingsOpen(true)}
            >
              ACP Test, Themes & Settings
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
