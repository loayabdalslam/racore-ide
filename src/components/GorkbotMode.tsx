import { useEffect, useState } from "react";
import {
  Activity,
  Brain,
  HeartPulse,
  Sparkles,
  BookOpen,
  Play,
  Save,
  Plus,
  Trash2,
  Code2,
  RefreshCw,
  AlertTriangle,
  Info,
  Zap,
  FileCode2,
  Send,
  X,
} from "lucide-react";
import {
  appendGorkbotLog,
  loadGorkbotFiles,
  runGorkbotHeartbeat,
  saveGorkbotFile,
} from "../lib/tauri";
import { useIdeStore } from "../store/useIdeStore";
import type {
  GorkbotMemoryFiles,
  GorkbotRoutine,
  HeartbeatReport,
} from "../types/ide";

type GorkbotTab = "feed" | "soul" | "memory" | "heartbeat" | "agents";

const DEFAULT_ROUTINES: GorkbotRoutine[] = [
  {
    id: "r-git-audit",
    name: "Pre-Commit Risk Audit",
    schedule: "On demand / Every 30m",
    prompt: "Inspect uncommitted git changes, spot bugs or security risks, and suggest improvements.",
    enabled: true,
  },
  {
    id: "r-todo-sweep",
    name: "TODO & FIXME Sweep",
    schedule: "Daily 09:00",
    prompt: "Summarize all TODO/FIXME items in the repo and rank them by priority.",
    enabled: true,
  },
  {
    id: "r-self-reflect",
    name: "Self-Improvement Reflection",
    schedule: "End of session",
    prompt: "Review today's memory log and suggest durable updates to MEMORY.md and AGENTS.md.",
    enabled: true,
  },
];

export function GorkbotMode() {
  const { workspaceRoot, openFile, setAppMode, sendChatMessage } = useIdeStore();

  const [tab, setTab] = useState<GorkbotTab>("feed");
  const [files, setFiles] = useState<GorkbotMemoryFiles | null>(null);
  const [report, setReport] = useState<HeartbeatReport | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [logEntry, setLogEntry] = useState("");

  // DiceBear Gaze Avatar customization
  const [seed, setSeed] = useState(() => localStorage.getItem("gorkbot_seed") || "GorkBot");
  const [style3d, setStyle3d] = useState(
    () => localStorage.getItem("gorkbot_gaze3d") === "true"
  );
  const [preset, setPreset] = useState(
    () => localStorage.getItem("gorkbot_preset") || "animated"
  );

  // Auto-Heartbeat loop
  const [autoBeat, setAutoBeat] = useState(false);

  // Editable Routines ("Show-How-It's-Done" workflows)
  const [routines, setRoutines] = useState<GorkbotRoutine[]>(() => {
    try {
      const raw = localStorage.getItem("gorkbot_routines");
      return raw ? JSON.parse(raw) : DEFAULT_ROUTINES;
    } catch {
      return DEFAULT_ROUTINES;
    }
  });
  const [newRoutineName, setNewRoutineName] = useState("");
  const [newRoutineSched, setNewRoutineSched] = useState("Every hour");
  const [newRoutinePrompt, setNewRoutinePrompt] = useState("");

  const avatarUrl = `https://api.dicebear.com/11.x/${
    style3d ? "gaze-3d" : "gaze"
  }/svg?seed=${encodeURIComponent(seed || "GorkBot")}&animation=true${
    preset ? `&preset=${encodeURIComponent(preset)}` : ""
  }`;

  const loadAll = async () => {
    try {
      const f = await loadGorkbotFiles();
      setFiles(f);
    } catch {
      // browser preview fallback
    }
  };

  const runHeartbeat = async () => {
    if (!workspaceRoot) return;
    setScanning(true);
    try {
      const res = await runGorkbotHeartbeat(workspaceRoot);
      setReport(res);
      setDismissed([]);
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    loadAll();
    runHeartbeat();
  }, [workspaceRoot]);

  useEffect(() => {
    if (!autoBeat) return;
    const t = setInterval(() => runHeartbeat(), 60_000);
    return () => clearInterval(t);
  }, [autoBeat, workspaceRoot]);

  const handleSaveFile = async (fileName: string, content: string) => {
    setSaving(true);
    setSaveMsg("");
    try {
      await saveGorkbotFile(fileName, content);
      setSaveMsg(`Saved ${fileName}`);
      setTimeout(() => setSaveMsg(""), 2000);
    } catch (e) {
      setSaveMsg(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleAppendLog = async () => {
    if (!logEntry.trim()) return;
    const updated = await appendGorkbotLog(logEntry.trim());
    setLogEntry("");
    setFiles((prev) => (prev ? { ...prev, dailyLog: updated } : prev));
  };

  const persistRoutines = (next: GorkbotRoutine[]) => {
    setRoutines(next);
    localStorage.setItem("gorkbot_routines", JSON.stringify(next));
  };

  const handleAddRoutine = () => {
    if (!newRoutineName.trim() || !newRoutinePrompt.trim()) return;
    const item: GorkbotRoutine = {
      id: `r-${Date.now()}`,
      name: newRoutineName.trim(),
      schedule: newRoutineSched.trim() || "On demand",
      prompt: newRoutinePrompt.trim(),
      enabled: true,
    };
    persistRoutines([item, ...routines]);
    setNewRoutineName("");
    setNewRoutinePrompt("");
  };

  const handOffToAgent = (prompt: string) => {
    setAppMode("codex");
    sendChatMessage(prompt, true);
  };

  const handleSelfReflect = () => {
    const context = `Perform an OpenClaw-style self-improvement reflection using my GorkBot workspace files below. Suggest concrete updates to MEMORY.md (durable decisions) and AGENTS.md (environment quirks & workflow fixes), plus any new reusable skill idea.\n\n### SOUL.md\n${files?.soul ?? ""}\n\n### MEMORY.md\n${files?.memory ?? ""}\n\n### AGENTS.md\n${files?.agentsManual ?? ""}\n\n### Today's Daily Log\n${files?.dailyLog ?? ""}`;
    handOffToAgent(context);
  };

  const visibleNudges = (report?.nudges ?? []).filter(
    (n) => !dismissed.includes(n.id)
  );

  return (
    <div className="gorkbot-shell">
      {/* Left Identity & Navigation Rail */}
      <aside className="gorkbot-rail">
        {/* Animated DiceBear Gaze Avatar Card */}
        <div className="gorkbot-avatar-card">
          <div className="gorkbot-avatar-ring">
            <img
              src={avatarUrl}
              alt="GorkBot DiceBear Gaze Avatar"
              className="gorkbot-avatar-img"
            />
            <span
              className="gorkbot-live-dot"
              title={scanning ? "Scanning workspace..." : "GorkBot Ready"}
              style={{ background: scanning ? "#dcdcaa" : "#4ec9b0" }}
            />
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>
              GorkBot
            </div>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
              Proactive · Self-Improving Agent
            </div>
          </div>

          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 5 }}>
            <input
              className="dark-input"
              style={{ fontSize: 11, textAlign: "center" }}
              value={seed}
              onChange={(e) => {
                setSeed(e.target.value);
                localStorage.setItem("gorkbot_seed", e.target.value);
              }}
              placeholder="DiceBear seed..."
            />
            <div style={{ display: "flex", gap: 4 }}>
              <button
                className={!style3d ? "primary-btn" : "secondary-btn"}
                style={{ flex: 1, padding: "3px 6px", fontSize: 10.5 }}
                onClick={() => {
                  setStyle3d(false);
                  localStorage.setItem("gorkbot_gaze3d", "false");
                }}
              >
                Gaze 2D
              </button>
              <button
                className={style3d ? "primary-btn" : "secondary-btn"}
                style={{ flex: 1, padding: "3px 6px", fontSize: 10.5 }}
                onClick={() => {
                  setStyle3d(true);
                  localStorage.setItem("gorkbot_gaze3d", "true");
                }}
              >
                Gaze 3D
              </button>
            </div>
            <select
              className="ai-pill-select"
              style={{ width: "100%", maxWidth: "none" }}
              value={preset}
              onChange={(e) => {
                setPreset(e.target.value);
                localStorage.setItem("gorkbot_preset", e.target.value);
              }}
            >
              <option value="animated">Preset: Animated</option>
              <option value="happy">Preset: Happy</option>
              <option value="round">Preset: Round</option>
              <option value="geometric">Preset: Geometric</option>
              <option value="">Preset: Default</option>
            </select>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="gorkbot-nav">
          {(
            [
              ["feed", "Proactive Feed", Activity],
              ["soul", "SOUL.md (Persona)", Sparkles],
              ["memory", "MEMORY.md & Logs", Brain],
              ["heartbeat", "HEARTBEAT & Routines", HeartPulse],
              ["agents", "AGENTS.md (Improve)", BookOpen],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              className={`settings-nav-item ${tab === id ? "active" : ""}`}
              style={{ gap: 8, justifyContent: "flex-start" }}
              onClick={() => setTab(id)}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
          <button className="primary-btn" onClick={handleSelfReflect}>
            <Zap size={13} /> Self-Reflect Now
          </button>
          <button className="secondary-btn" onClick={() => setAppMode("ide")}>
            <Code2 size={13} /> Back to IDE
          </button>
        </div>
      </aside>

      {/* Main Right Workspace */}
      <section className="gorkbot-main">
        <header className="codex-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <strong style={{ fontSize: 13.5 }}>
              {tab === "feed" && "Proactive Heartbeat Feed"}
              {tab === "soul" && "SOUL.md — Identity & Core Directives"}
              {tab === "memory" && "MEMORY.md & Daily Logs"}
              {tab === "heartbeat" && "HEARTBEAT.md & Autonomous Routines"}
              {tab === "agents" && "AGENTS.md — Self-Improvement Manual"}
            </strong>
            {saveMsg && <span className="badge badge-local">{saveMsg}</span>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {tab === "feed" && (
              <>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, color: "var(--text-secondary)" }}>
                  <input
                    type="checkbox"
                    checked={autoBeat}
                    onChange={(e) => setAutoBeat(e.target.checked)}
                  />
                  Auto-Heartbeat (60s)
                </label>
                <button className="primary-btn" onClick={runHeartbeat} disabled={scanning}>
                  <RefreshCw size={12} className={scanning ? "spin" : ""} /> Run Heartbeat
                </button>
              </>
            )}
          </div>
        </header>

        <div className="gorkbot-content">
          {tab === "feed" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {/* KPI Metrics Strip */}
              <div className="gorkbot-metrics">
                <div className="gorkbot-metric-card">
                  <span className="field-label">Files Scanned</span>
                  <strong>{report?.filesScanned ?? 0}</strong>
                </div>
                <div className="gorkbot-metric-card">
                  <span className="field-label">Dirty Git Files</span>
                  <strong style={{ color: (report?.dirtyGitFiles ?? 0) > 0 ? "#e2c08d" : "#4ec9b0" }}>
                    {report?.dirtyGitFiles ?? 0}
                  </strong>
                </div>
                <div className="gorkbot-metric-card">
                  <span className="field-label">TODO / FIXME</span>
                  <strong>{report?.todosFound ?? 0}</strong>
                </div>
                <div className="gorkbot-metric-card">
                  <span className="field-label">Untested Modules</span>
                  <strong style={{ color: (report?.untestedModules ?? 0) > 0 ? "#c586c0" : "#4ec9b0" }}>
                    {report?.untestedModules ?? 0}
                  </strong>
                </div>
              </div>

              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                Last heartbeat: {report?.scannedAt ?? "running..."} · Storage: {files?.storageDir ?? "~/.racore-ide/gorkbot"}
              </div>

              {/* Proactive Nudge Cards */}
              {visibleNudges.length === 0 ? (
                <div className="welcome-card" style={{ padding: 24, textAlign: "center" }}>
                  All clear! GorkBot found no pending nudges right now.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {visibleNudges.map((n) => (
                    <div
                      key={n.id}
                      className="gorkbot-nudge-card"
                      style={{
                        borderInlineStartColor:
                          n.severity === "warn"
                            ? "#e2c08d"
                            : n.severity === "action"
                              ? "#c586c0"
                              : "#4f9cf9",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                          {n.severity === "warn" ? (
                            <AlertTriangle size={14} color="#e2c08d" />
                          ) : n.severity === "action" ? (
                            <Zap size={14} color="#c586c0" />
                          ) : (
                            <Info size={14} color="#4f9cf9" />
                          )}
                          <strong style={{ fontSize: 13 }}>{n.title}</strong>
                          <span className="badge badge-api">{n.category}</span>
                        </div>
                        <button
                          className="icon-btn"
                          onClick={() => setDismissed((d) => [...d, n.id])}
                          title="Dismiss nudge"
                        >
                          <X size={13} />
                        </button>
                      </div>
                      <p style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                        {n.detail}
                      </p>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          className="primary-btn"
                          style={{ padding: "4px 10px", fontSize: 11.5 }}
                          onClick={() => handOffToAgent(n.suggestedPrompt)}
                        >
                          <Send size={11} /> Execute with ROLX
                        </button>
                        {n.filePath && (
                          <button
                            className="secondary-btn"
                            style={{ padding: "4px 10px", fontSize: 11.5 }}
                            onClick={() => {
                              openFile(n.filePath!);
                              setAppMode("ide");
                            }}
                          >
                            <FileCode2 size={11} /> Open File
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "soul" && files && (
            <div className="gorkbot-editor-pane">
              <p className="gorkbot-hint">
                OpenClaw-style <code>SOUL.md</code> defines GorkBot's voice, prime directives, values, and anti-patterns.
              </p>
              <textarea
                dir="auto"
                className="gorkbot-textarea"
                value={files.soul}
                onChange={(e) => setFiles({ ...files, soul: e.target.value })}
              />
              <button className="primary-btn" style={{ alignSelf: "flex-start" }} onClick={() => handleSaveFile("SOUL.md", files.soul)} disabled={saving}>
                <Save size={13} /> Save SOUL.md
              </button>
            </div>
          )}

          {tab === "memory" && files && (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="gorkbot-editor-pane">
                <p className="gorkbot-hint">
                  <code>MEMORY.md</code> — concise long-term durable facts, decisions, and learned user preferences.
                </p>
                <textarea
                  dir="auto"
                  className="gorkbot-textarea"
                  style={{ minHeight: 210 }}
                  value={files.memory}
                  onChange={(e) => setFiles({ ...files, memory: e.target.value })}
                />
                <button className="primary-btn" style={{ alignSelf: "flex-start" }} onClick={() => handleSaveFile("MEMORY.md", files.memory)} disabled={saving}>
                  <Save size={13} /> Save MEMORY.md
                </button>
              </div>

              <div className="gorkbot-editor-pane">
                <p className="gorkbot-hint">
                  Daily Log (<code>{files.dailyLogName}</code>) — raw observations promoted to long-term memory during reflection.
                </p>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    dir="auto"
                    className="dark-input"
                    placeholder="Append a quick observation or lesson..."
                    value={logEntry}
                    onChange={(e) => setLogEntry(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAppendLog()}
                  />
                  <button className="secondary-btn" onClick={handleAppendLog}>
                    <Plus size={13} /> Log
                  </button>
                </div>
                <textarea
                  dir="auto"
                  className="gorkbot-textarea"
                  style={{ minHeight: 160 }}
                  value={files.dailyLog}
                  onChange={(e) => setFiles({ ...files, dailyLog: e.target.value })}
                />
                <button className="secondary-btn" style={{ alignSelf: "flex-start" }} onClick={() => handleSaveFile(files.dailyLogName, files.dailyLog)} disabled={saving}>
                  <Save size={13} /> Save Daily Log
                </button>
              </div>
            </div>
          )}

          {tab === "heartbeat" && files && (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="gorkbot-editor-pane">
                <p className="gorkbot-hint">
                  <code>HEARTBEAT.md</code> — checklist evaluated during proactive background cycles.
                </p>
                <textarea
                  dir="auto"
                  className="gorkbot-textarea"
                  style={{ minHeight: 150 }}
                  value={files.heartbeat}
                  onChange={(e) => setFiles({ ...files, heartbeat: e.target.value })}
                />
                <button className="primary-btn" style={{ alignSelf: "flex-start" }} onClick={() => handleSaveFile("HEARTBEAT.md", files.heartbeat)} disabled={saving}>
                  <Save size={13} /> Save HEARTBEAT.md
                </button>
              </div>

              <div>
                <h3 style={{ fontSize: 13.5, marginBottom: 8 }}>
                  GrokBot Routines ("Show-How-It's-Done" Workflows)
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 6, marginBottom: 6 }}>
                  <input className="dark-input" placeholder="Routine name..." value={newRoutineName} onChange={(e) => setNewRoutineName(e.target.value)} />
                  <input className="dark-input" placeholder="Schedule..." value={newRoutineSched} onChange={(e) => setNewRoutineSched(e.target.value)} />
                </div>
                <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
                  <input dir="auto" className="dark-input" placeholder="Prompt / workflow instruction..." value={newRoutinePrompt} onChange={(e) => setNewRoutinePrompt(e.target.value)} />
                  <button className="primary-btn" onClick={handleAddRoutine}>
                    <Plus size={13} /> Add
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {routines.map((rt) => (
                    <div key={rt.id} className="gorkbot-nudge-card" style={{ borderInlineStartColor: "#4ec9b0" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <strong style={{ fontSize: 13 }}>{rt.name}</strong>{" "}
                          <span className="badge badge-local">{rt.schedule}</span>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            className="primary-btn"
                            style={{ padding: "3px 9px", fontSize: 11 }}
                            onClick={() => handOffToAgent(rt.prompt)}
                          >
                            <Play size={11} /> Run
                          </button>
                          <button
                            className="icon-btn"
                            onClick={() => persistRoutines(routines.filter((x) => x.id !== rt.id))}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      <div dir="auto" style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {rt.prompt}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "agents" && files && (
            <div className="gorkbot-editor-pane">
              <p className="gorkbot-hint">
                <code>AGENTS.md</code> — operating manual, host environment quirks, and self-improvement lessons so mistakes never repeat.
              </p>
              <textarea
                dir="auto"
                className="gorkbot-textarea"
                style={{ minHeight: 280 }}
                value={files.agentsManual}
                onChange={(e) => setFiles({ ...files, agentsManual: e.target.value })}
              />
              <div style={{ display: "flex", gap: 8 }}>
                <button className="primary-btn" onClick={() => handleSaveFile("AGENTS.md", files.agentsManual)} disabled={saving}>
                  <Save size={13} /> Save AGENTS.md
                </button>
                <button className="secondary-btn" onClick={handleSelfReflect}>
                  <Zap size={13} /> Run Self-Reflection
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
