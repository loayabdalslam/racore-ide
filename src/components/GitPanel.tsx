import { useState } from "react";
import {
  Plus,
  Minus,
  Undo2,
  Check,
  RefreshCw,
  ArrowDown,
  ArrowUp,
  GitCommitHorizontal,
  GitBranch,
  ChevronDown,
  ChevronRight,
  FileDiff,
} from "lucide-react";
import { FileIcon } from "../lib/icons";
import {
  getGitDiff,
  gitCommit,
  gitDiscardFile,
  gitStageAll,
  gitStageFile,
  gitSync,
  gitUnstageAll,
  gitUnstageFile,
} from "../lib/tauri";
import { useIdeStore } from "../store/useIdeStore";

function statusColor(status: string) {
  if (status.includes("U") || status.includes("A") || status.includes("?")) return "#73c991";
  if (status.includes("D")) return "#f14c4c";
  if (status.includes("R")) return "#4fc1ff";
  return "#e2c08d";
}

export function GitPanel() {
  const { workspaceRoot, gitSummary, refreshWorkspace, openFile } = useIdeStore();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; err?: boolean } | null>(null);
  const [openStaged, setOpenStaged] = useState(true);
  const [openChanges, setOpenChanges] = useState(true);
  const [openGraph, setOpenGraph] = useState(true);
  const [diffText, setDiffText] = useState<{ path: string; diff: string } | null>(null);

  if (!gitSummary.isRepo) {
    return (
      <div className="sidebar-empty">
        <GitBranch size={20} color="var(--text-muted)" />
        <span>Not a Git repository.</span>
      </div>
    );
  }

  const runAction = async (fn: () => Promise<unknown>, okMsg?: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      await refreshWorkspace();
      if (okMsg) setFeedback({ text: okMsg });
    } catch (e) {
      setFeedback({ text: String(e), err: true });
    } finally {
      setBusy(false);
    }
  };

  const handleCommit = async () => {
    if (!message.trim()) return;
    await runAction(async () => {
      if (gitSummary.stagedChanges.length === 0 && gitSummary.changes.length > 0) {
        await gitStageAll(workspaceRoot);
      }
      await gitCommit(workspaceRoot, message.trim());
      setMessage("");
    }, "Committed changes.");
  };

  const handleOpenDiff = async (relPath: string) => {
    try {
      const diff = await getGitDiff(workspaceRoot, relPath);
      setDiffText({ path: relPath, diff: diff || "No diff (untracked or staged new file)." });
    } catch (e) {
      setDiffText({ path: relPath, diff: String(e) });
    }
  };

  const sep = workspaceRoot.includes("\\") ? "\\" : "/";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {/* Top Action Bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "6px 10px",
          borderBottom: "1px solid var(--border-subtle)",
          fontSize: 11.5,
          color: "var(--text-secondary)",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <GitBranch size={12} color="var(--accent-blue)" />
          <strong style={{ color: "var(--text-primary)" }}>{gitSummary.branch}</strong>
        </span>
        <div style={{ display: "flex", gap: 2 }}>
          <button
            className="icon-btn"
            style={{ width: 22, height: 22 }}
            onClick={() => runAction(() => gitSync(workspaceRoot, "pull"), "Pulled latest.")}
            disabled={busy}
            title="Pull"
          >
            <ArrowDown size={13} />
          </button>
          <button
            className="icon-btn"
            style={{ width: 22, height: 22 }}
            onClick={() => runAction(() => gitSync(workspaceRoot, "push"), "Pushed commits.")}
            disabled={busy}
            title="Push"
          >
            <ArrowUp size={13} />
          </button>
          <button
            className="icon-btn"
            style={{ width: 22, height: 22 }}
            onClick={() => refreshWorkspace()}
            title="Refresh Git"
          >
            <RefreshCw size={12} className={busy ? "spin" : ""} />
          </button>
        </div>
      </div>

      {/* Commit Box */}
      <div style={{ padding: "8px 10px", display: "flex", flexDirection: "column", gap: 6 }}>
        <textarea
          className="dark-input"
          rows={2}
          style={{ resize: "vertical", fontSize: 12 }}
          placeholder={`Message (Ctrl+Enter to commit on "${gitSummary.branch}")`}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              handleCommit();
            }
          }}
        />
        <button
          className="primary-btn"
          style={{ width: "100%", height: 28, fontSize: 12 }}
          onClick={handleCommit}
          disabled={
            busy ||
            !message.trim() ||
            (gitSummary.stagedChanges.length === 0 && gitSummary.changes.length === 0)
          }
        >
          <Check size={13} />
          Commit
          {gitSummary.stagedChanges.length > 0
            ? ` (${gitSummary.stagedChanges.length} staged)`
            : ""}
        </button>
        {feedback && (
          <div
            style={{
              fontSize: 11,
              color: feedback.err ? "#f48771" : "#73c991",
              lineHeight: 1.35,
            }}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* Scrollable Sections */}
      <div style={{ flex: 1, overflowY: "auto" }}>
        {/* Staged Changes */}
        {gitSummary.stagedChanges.length > 0 && (
          <div>
            <div
              className="workspace-section-header"
              style={{ justifyContent: "space-between", paddingRight: 8 }}
              onClick={() => setOpenStaged((v) => !v)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                {openStaged ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                Staged Changes
                <span className="badge badge-local">{gitSummary.stagedChanges.length}</span>
              </span>
              <button
                className="icon-btn"
                style={{ width: 20, height: 20 }}
                onClick={(e) => {
                  e.stopPropagation();
                  runAction(() => gitUnstageAll(workspaceRoot));
                }}
                title="Unstage All"
              >
                <Minus size={12} />
              </button>
            </div>
            {openStaged &&
              gitSummary.stagedChanges.map((c) => {
                const fileName = c.path.split(/[/\\]/).pop() ?? c.path;
                return (
                  <div
                    key={`staged-${c.path}`}
                    className="tree-row"
                    style={{ paddingLeft: 16, gap: 6 }}
                    onClick={() => handleOpenDiff(c.path)}
                    title={c.path}
                  >
                    <FileIcon name={fileName} size={13} />
                    <span className="tree-row-name" style={{ flex: 1 }}>
                      {fileName}
                    </span>
                    <button
                      className="tab-close"
                      style={{ width: 16, height: 16, opacity: 0.8 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        runAction(() => gitUnstageFile(workspaceRoot, c.path));
                      }}
                      title="Unstage"
                    >
                      <Minus size={11} />
                    </button>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        width: 14,
                        textAlign: "right",
                        color: statusColor(c.status),
                      }}
                    >
                      {c.status}
                    </span>
                  </div>
                );
              })}
          </div>
        )}

        {/* Changes (Unstaged) */}
        <div>
          <div
            className="workspace-section-header"
            style={{ justifyContent: "space-between", paddingRight: 8 }}
            onClick={() => setOpenChanges((v) => !v)}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              {openChanges ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              Changes
              <span className="badge badge-api">{gitSummary.changes.length}</span>
            </span>
            {gitSummary.changes.length > 0 && (
              <button
                className="icon-btn"
                style={{ width: 20, height: 20 }}
                onClick={(e) => {
                  e.stopPropagation();
                  runAction(() => gitStageAll(workspaceRoot));
                }}
                title="Stage All Changes"
              >
                <Plus size={12} />
              </button>
            )}
          </div>
          {openChanges &&
            (gitSummary.changes.length === 0 ? (
              <div style={{ fontSize: 11.5, color: "var(--text-muted)", padding: "6px 18px" }}>
                Working tree clean.
              </div>
            ) : (
              gitSummary.changes.map((c) => {
                const fileName = c.path.split(/[/\\]/).pop() ?? c.path;
                return (
                  <div
                    key={`chg-${c.path}`}
                    className="tree-row"
                    style={{ paddingLeft: 16, gap: 5 }}
                    onClick={() => openFile(`${workspaceRoot}${sep}${c.path}`, fileName)}
                    title={c.path}
                  >
                    <FileIcon name={fileName} size={13} />
                    <span className="tree-row-name" style={{ flex: 1 }}>
                      {fileName}
                    </span>
                    <button
                      className="tab-close"
                      style={{ width: 16, height: 16, opacity: 0.7 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenDiff(c.path);
                      }}
                      title="View Diff"
                    >
                      <FileDiff size={11} />
                    </button>
                    {c.status !== "U" && (
                      <button
                        className="tab-close"
                        style={{ width: 16, height: 16, opacity: 0.7 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Discard changes in ${fileName}?`)) {
                            runAction(() => gitDiscardFile(workspaceRoot, c.path));
                          }
                        }}
                        title="Discard Changes"
                      >
                        <Undo2 size={11} />
                      </button>
                    )}
                    <button
                      className="tab-close"
                      style={{ width: 16, height: 16, opacity: 0.85 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        runAction(() => gitStageFile(workspaceRoot, c.path));
                      }}
                      title="Stage Changes"
                    >
                      <Plus size={11} />
                    </button>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        width: 14,
                        textAlign: "right",
                        color: statusColor(c.status),
                      }}
                    >
                      {c.status}
                    </span>
                  </div>
                );
              })
            ))}
        </div>

        {/* Inline Diff Preview Drawer */}
        {diffText && (
          <div
            style={{
              margin: "8px",
              borderRadius: 6,
              border: "1px solid var(--border-default)",
              background: "#111",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "4px 8px",
                fontSize: 10.5,
                background: "#1c1c1c",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <span>Diff: {diffText.path}</span>
              <button className="menu-btn" style={{ padding: "0 4px" }} onClick={() => setDiffText(null)}>
                ×
              </button>
            </div>
            <pre
              style={{
                padding: 8,
                fontSize: 10.5,
                fontFamily: "var(--font-mono)",
                maxHeight: 160,
                overflow: "auto",
                color: "#d4d4d4",
                whiteSpace: "pre-wrap",
              }}
            >
              {diffText.diff}
            </pre>
          </div>
        )}

        {/* Git Graph / Recent Commits Tree */}
        <div style={{ marginTop: 8, borderTop: "1px solid var(--border-subtle)", paddingTop: 4 }}>
          <div
            className="workspace-section-header"
            onClick={() => setOpenGraph((v) => !v)}
          >
            {openGraph ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <span>Graph</span>
          </div>
          {openGraph &&
            (gitSummary.commits ?? []).map((cm) => (
              <div
                key={cm.hash}
                className="search-result-item"
                style={{ display: "flex", gap: 7, padding: "5px 12px" }}
                title={`${cm.hash} — ${cm.author} (${cm.date})`}
              >
                <GitCommitHorizontal
                  size={14}
                  color="var(--accent-blue)"
                  style={{ flexShrink: 0, marginTop: 2 }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: "var(--text-primary)",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {cm.message}
                  </div>
                  <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                    <code style={{ color: "#7aa2f7" }}>{cm.shortHash}</code> · {cm.author} · {cm.date}
                  </div>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
