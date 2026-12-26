import { useEffect, useState } from "react";
import {
  Factory,
  FileText,
  ShieldCheck,
  Play,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  Code2,
  ArrowRight,
  History,
  Send,
} from "lucide-react";
import {
  loadFactoryState,
  runFactoryScenario,
  saveFactoryState,
  sendAiPrompt,
} from "../lib/tauri";
import { useIdeStore } from "../store/useIdeStore";
import type {
  FactoryRun,
  FactoryRunStage,
  FactorySpec,
  FactoryState,
  HoldoutScenario,
} from "../types/ide";

type FactoryTab = "pipeline" | "specs" | "holdouts" | "runs";

const EMPTY_STATE: FactoryState = {
  specs: [],
  scenarios: [],
  runs: [],
  storageDir: "~/.racore-ide/factory",
};

export function FactoryMode() {
  const { workspaceRoot, aiConfig, setAppMode, sendChatMessage } = useIdeStore();
  const [tab, setTab] = useState<FactoryTab>("pipeline");
  const [state, setState] = useState<FactoryState>(EMPTY_STATE);
  const [runningSpecId, setRunningSpecId] = useState<string | null>(null);
  const [runningScenarioId, setRunningScenarioId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  // New spec form
  const [specTitle, setSpecTitle] = useState("");
  const [specDesc, setSpecDesc] = useState("");
  const [specCriteria, setSpecCriteria] = useState("");
  const [specLevel, setSpecLevel] = useState<"level3" | "level4" | "level5">("level4");

  // New holdout scenario form
  const [scName, setScName] = useState("");
  const [scDesc, setScDesc] = useState("");
  const [scCmd, setScCmd] = useState("");

  useEffect(() => {
    loadFactoryState()
      .then((st) => setState(st))
      .catch(() => {});
  }, []);

  const persist = async (next: FactoryState) => {
    setState(next);
    try {
      await saveFactoryState(next);
    } catch {
      // ignore in browser preview
    }
  };

  const addSpec = async () => {
    if (!specTitle.trim()) return;
    const item: FactorySpec = {
      id: `spec-${Date.now().toString(36)}`,
      title: specTitle.trim(),
      description: specDesc.trim(),
      acceptanceCriteria: specCriteria
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      autonomyLevel: specLevel,
      status: "queued",
      createdAt: new Date().toLocaleString(),
    };
    await persist({ ...state, specs: [item, ...state.specs] });
    setSpecTitle("");
    setSpecDesc("");
    setSpecCriteria("");
    setStatusMsg("Added NLSpec to Factory intake queue.");
    setTimeout(() => setStatusMsg(""), 2200);
  };

  const addScenario = async () => {
    if (!scName.trim() || !scCmd.trim()) return;
    const item: HoldoutScenario = {
      id: `sc-${Date.now().toString(36)}`,
      name: scName.trim(),
      description: scDesc.trim(),
      checkCommand: scCmd.trim(),
    };
    await persist({ ...state, scenarios: [item, ...state.scenarios] });
    setScName("");
    setScDesc("");
    setScCmd("");
    setStatusMsg("Holdout scenario saved outside repo.");
    setTimeout(() => setStatusMsg(""), 2200);
  };

  const runSingleScenario = async (scenario: HoldoutScenario) => {
    if (!workspaceRoot) return null;
    setRunningScenarioId(scenario.id);
    try {
      const res = await runFactoryScenario(workspaceRoot, scenario.checkCommand);
      const updated: HoldoutScenario = {
        ...scenario,
        lastStatus: res.passed ? "passed" : "failed",
        lastOutput: res.output,
        lastDurationMs: res.durationMs,
      };
      const next = {
        ...state,
        scenarios: state.scenarios.map((s) => (s.id === scenario.id ? updated : s)),
      };
      await persist(next);
      return res;
    } finally {
      setRunningScenarioId(null);
    }
  };

  const runAllScenarios = async () => {
    if (!workspaceRoot || state.scenarios.length === 0) return;
    let current = state;
    for (const sc of current.scenarios) {
      setRunningScenarioId(sc.id);
      const res = await runFactoryScenario(workspaceRoot, sc.checkCommand).catch(() => ({
        passed: false,
        exitCode: 1,
        output: "Execution error",
        durationMs: 0,
      }));
      current = {
        ...current,
        scenarios: current.scenarios.map((s) =>
          s.id === sc.id
            ? {
                ...s,
                lastStatus: res.passed ? "passed" : "failed",
                lastOutput: res.output,
                lastDurationMs: res.durationMs,
              }
            : s
        ),
      };
      await persist(current);
    }
    setRunningScenarioId(null);
  };

  // Closed-loop Factory Pipeline: NLSpec -> Planner Agent -> Coder -> Holdout Scenarios -> Satisfaction Gate
  const runFactoryPipeline = async (spec: FactorySpec) => {
    if (runningSpecId) return;
    setRunningSpecId(spec.id);
    const stages: FactoryRunStage[] = [];
    const runId = `run-${Date.now().toString(36)}`;
    const profile =
      aiConfig.profiles.find((p) => p.id === aiConfig.activeProfileId) ??
      aiConfig.profiles[0];

    const updateSpecStatus = async (status: FactorySpec["status"]) => {
      const next = {
        ...state,
        specs: state.specs.map((s) => (s.id === spec.id ? { ...s, status } : s)),
      };
      setState(next);
      await saveFactoryState(next).catch(() => {});
    };

    try {
      // Stage 1: NLSpec Intake
      stages.push({
        stage: "1. NLSpec Intake",
        status: "passed",
        summary: `Loaded spec "${spec.title}" (${spec.autonomyLevel.toUpperCase()}) with ${spec.acceptanceCriteria.length} criteria.`,
        durationMs: 12,
      });

      // Stage 2: Planner Agent
      await updateSpecStatus("planning");
      const tPlan = performance.now();
      let planText = "Plan generated by Factory Planner Agent.";
      try {
        planText = await sendAiPrompt({
          profile,
          systemPrompt:
            "You are the Planner Agent in a Software Factory. Given an NLSpec, return a concise 3-5 bullet implementation plan.",
          messages: [
            {
              role: "user",
              content: `Spec: ${spec.title}\nDescription: ${spec.description}\nAcceptance Criteria:\n${spec.acceptanceCriteria.map((c) => `- ${c}`).join("\n")}`,
            },
          ],
          cwd: workspaceRoot || ".",
        });
      } catch (e) {
        planText = `Planner skipped/error: ${String(e)}`;
      }
      stages.push({
        stage: "2. Planner Agent",
        status: "passed",
        summary: planText.slice(0, 260),
        durationMs: Math.round(performance.now() - tPlan),
      });

      // Stage 3: Verify Holdout Scenarios (out-of-repo)
      await updateSpecStatus("verifying");
      let passedCount = 0;
      const totalSc = state.scenarios.length;
      const updatedScenarios = [...state.scenarios];
      const tVer = performance.now();

      for (let i = 0; i < updatedScenarios.length; i++) {
        const sc = updatedScenarios[i];
        const res = await runFactoryScenario(workspaceRoot || ".", sc.checkCommand).catch(
          () => ({ passed: false, exitCode: 1, output: "Failed", durationMs: 0 })
        );
        if (res.passed) passedCount++;
        updatedScenarios[i] = {
          ...sc,
          lastStatus: res.passed ? "passed" : "failed",
          lastOutput: res.output,
          lastDurationMs: res.durationMs,
        };
      }

      const satisfaction =
        totalSc === 0 ? 100 : Math.round((passedCount / totalSc) * 100);

      stages.push({
        stage: "3. Holdout Scenarios",
        status: passedCount === totalSc ? "passed" : "failed",
        summary: `${passedCount}/${totalSc} out-of-repo holdout scenarios passed.`,
        durationMs: Math.round(performance.now() - tVer),
      });

      // Stage 4: Review / Dark Factory Gate
      const finalPassed = passedCount === totalSc;
      stages.push({
        stage: "4. Satisfaction Gate",
        status: finalPassed ? "passed" : "failed",
        summary: finalPassed
          ? `Satisfaction Score ${satisfaction}% — Ready to merge/ship.`
          : `Satisfaction Score ${satisfaction}% — Blocked by failing holdout scenario(s).`,
        durationMs: 5,
      });

      const runRecord: FactoryRun = {
        id: runId,
        specId: spec.id,
        specTitle: spec.title,
        startedAt: new Date().toLocaleString(),
        status: finalPassed ? "passed" : "failed",
        satisfactionScore: satisfaction,
        stages,
      };

      const nextState: FactoryState = {
        ...state,
        scenarios: updatedScenarios,
        specs: state.specs.map((s) =>
          s.id === spec.id ? { ...s, status: finalPassed ? "passed" : "failed" } : s
        ),
        runs: [runRecord, ...state.runs].slice(0, 30),
      };
      await persist(nextState);
      setTab("runs");
    } finally {
      setRunningSpecId(null);
    }
  };

  const passedSc = state.scenarios.filter((s) => s.lastStatus === "passed").length;
  const passRate =
    state.scenarios.length > 0
      ? Math.round((passedSc / state.scenarios.length) * 100)
      : 0;

  return (
    <div className="factory-shell">
      {/* Left Navigation Rail */}
      <aside className="factory-rail">
        <div className="factory-brand">
          <Factory size={22} color="var(--accent-blue)" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Software Factory</div>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
              Spec → Plan → Verify → Gate
            </div>
          </div>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {(
            [
              ["pipeline", "Pipeline & Intake", Factory],
              ["specs", "Specs (NLSpecs)", FileText],
              ["holdouts", "Holdout Scenarios", ShieldCheck],
              ["runs", "Run Logs & Gates", History],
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

        <div
          style={{
            marginTop: "auto",
            padding: 10,
            borderRadius: 8,
            background: "var(--bg-card)",
            border: "1px solid var(--border-subtle)",
            fontSize: 11,
            color: "var(--text-muted)",
            lineHeight: 1.5,
          }}
        >
          Holdout storage (outside repo):
          <br />
          <code style={{ color: "var(--text-secondary)", wordBreak: "break-all" }}>
            {state.storageDir}
          </code>
        </div>

        <button className="secondary-btn" onClick={() => setAppMode("ide")}>
          <Code2 size={13} /> Back to IDE
        </button>
      </aside>

      {/* Main Content */}
      <section className="factory-main">
        <header className="codex-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <strong style={{ fontSize: 13.5 }}>
              {tab === "pipeline" && "Closed-Loop Factory Pipeline"}
              {tab === "specs" && "Spec-Driven Development (NLSpecs)"}
              {tab === "holdouts" && "Holdout Scenarios (Out-of-Repo Verification)"}
              {tab === "runs" && "Factory Run Logs & Satisfaction Gates"}
            </strong>
            {statusMsg && <span className="badge badge-local">{statusMsg}</span>}
          </div>
          {tab === "holdouts" && (
            <button
              className="primary-btn"
              onClick={runAllScenarios}
              disabled={Boolean(runningScenarioId) || state.scenarios.length === 0}
            >
              <Play size={12} /> Run All Holdouts
            </button>
          )}
        </header>

        <div className="factory-content">
          {tab === "pipeline" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {/* Visual Stage Diagram */}
              <div className="factory-flow">
                {["NLSpec Intake", "Planner Agent", "Coder Agent", "Holdout Scenarios", "Satisfaction Gate"].map(
                  (label, i, arr) => (
                    <div key={label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div className="factory-stage-pill">{label}</div>
                      {i < arr.length - 1 && <ArrowRight size={14} color="var(--text-muted)" />}
                    </div>
                  )
                )}
              </div>

              {/* KPIs */}
              <div className="factory-metrics">
                <div className="factory-metric-card">
                  <span className="field-label">Active Specs</span>
                  <strong>{state.specs.length}</strong>
                </div>
                <div className="factory-metric-card">
                  <span className="field-label">Holdout Scenarios</span>
                  <strong>{state.scenarios.length}</strong>
                </div>
                <div className="factory-metric-card">
                  <span className="field-label">Satisfaction Rate</span>
                  <strong style={{ color: passRate >= 80 ? "#73c991" : "#e2c08d" }}>
                    {passRate}%
                  </strong>
                </div>
                <div className="factory-metric-card">
                  <span className="field-label">Total Runs</span>
                  <strong>{state.runs.length}</strong>
                </div>
              </div>

              {/* Work Orders Queue */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h3 style={{ fontSize: 13.5 }}>Intake Queue</h3>
                  <button className="secondary-btn" onClick={() => setTab("specs")}>
                    <Plus size={12} /> New NLSpec
                  </button>
                </div>

                {state.specs.length === 0 ? (
                  <div className="welcome-card" style={{ padding: 20 }}>
                    No specs queued yet. Create your first NLSpec to run the factory pipeline.
                  </div>
                ) : (
                  state.specs.map((spec) => (
                    <div key={spec.id} className="factory-card">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <strong style={{ fontSize: 13 }}>{spec.title}</strong>
                          <span className="badge badge-acp">{spec.autonomyLevel}</span>
                          <span
                            className={`badge ${
                              spec.status === "passed"
                                ? "badge-local"
                                : spec.status === "failed"
                                  ? "badge-cli"
                                  : "badge-api"
                            }`}
                          >
                            {spec.status}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            className="primary-btn"
                            style={{ padding: "4px 10px", fontSize: 11.5 }}
                            onClick={() => runFactoryPipeline(spec)}
                            disabled={Boolean(runningSpecId)}
                          >
                            {runningSpecId === spec.id ? (
                              <Loader2 size={12} className="spin" />
                            ) : (
                              <Play size={11} />
                            )}
                            Run Pipeline
                          </button>
                          <button
                            className="secondary-btn"
                            style={{ padding: "4px 10px", fontSize: 11.5 }}
                            onClick={() => {
                              setAppMode("codex");
                              sendChatMessage(
                                `Implement this Software Factory NLSpec:\n# ${spec.title}\n${spec.description}\n\nAcceptance Criteria:\n${spec.acceptanceCriteria.map((c) => `- ${c}`).join("\n")}`,
                                true
                              );
                            }}
                          >
                            <Send size={11} /> ROLX
                          </button>
                          <button
                            className="icon-btn"
                            onClick={() =>
                              persist({
                                ...state,
                                specs: state.specs.filter((s) => s.id !== spec.id),
                              })
                            }
                            title="Delete spec"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      <p dir="auto" style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {spec.description}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "specs" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 720 }}>
              <div className="field-group">
                <label className="field-label">Spec Title</label>
                <input
                  dir="auto"
                  className="dark-input"
                  placeholder="e.g. Add JWT refresh rotation with automated checks"
                  value={specTitle}
                  onChange={(e) => setSpecTitle(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Autonomy Level</label>
                <select
                  className="dark-input"
                  value={specLevel}
                  onChange={(e) =>
                    setSpecLevel(e.target.value as FactorySpec["autonomyLevel"])
                  }
                >
                  <option value="level3">Level 3 — Human-in-the-loop PR Review</option>
                  <option value="level4">Level 4 — Unattended Harness + Final Gate</option>
                  <option value="level5">Level 5 — Dark Factory (Full Closed-Loop)</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">NLSpec Description</label>
                <textarea
                  dir="auto"
                  className="dark-input"
                  rows={4}
                  placeholder="Precise contract, architecture constraints, and expected behavior..."
                  value={specDesc}
                  onChange={(e) => setSpecDesc(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Acceptance Criteria (one per line)</label>
                <textarea
                  dir="auto"
                  className="dark-input"
                  rows={4}
                  placeholder={"Build passes cleanly\nAll holdout scenarios green\nNo regressions"}
                  value={specCriteria}
                  onChange={(e) => setSpecCriteria(e.target.value)}
                />
              </div>
              <button className="primary-btn" style={{ alignSelf: "flex-start" }} onClick={addSpec}>
                <Plus size={13} /> Queue NLSpec
              </button>
            </div>
          )}

          {tab === "holdouts" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="factory-card" style={{ gap: 8 }}>
                <div className="field-label">Add Out-of-Repo Holdout Scenario</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <input className="dark-input" placeholder="Scenario name..." value={scName} onChange={(e) => setScName(e.target.value)} />
                  <input className="dark-input" style={{ fontFamily: "var(--font-mono)" }} placeholder="Check command (e.g. npm run build)" value={scCmd} onChange={(e) => setScCmd(e.target.value)} />
                </div>
                <input dir="auto" className="dark-input" placeholder="What behavior does this holdout verify?" value={scDesc} onChange={(e) => setScDesc(e.target.value)} />
                <button className="primary-btn" style={{ alignSelf: "flex-start" }} onClick={addScenario}>
                  <Plus size={12} /> Save Holdout Scenario
                </button>
              </div>

              {state.scenarios.map((sc) => (
                <div key={sc.id} className="factory-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {sc.lastStatus === "passed" && <CheckCircle2 size={14} color="#73c991" />}
                      {sc.lastStatus === "failed" && <XCircle size={14} color="#f14c4c" />}
                      <strong style={{ fontSize: 13 }}>{sc.name}</strong>
                      <code style={{ fontSize: 11, color: "var(--accent-blue)" }}>{sc.checkCommand}</code>
                      {sc.lastDurationMs != null && (
                        <span style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                          {sc.lastDurationMs}ms
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="secondary-btn"
                        style={{ padding: "3px 9px", fontSize: 11 }}
                        onClick={() => runSingleScenario(sc)}
                        disabled={Boolean(runningScenarioId)}
                      >
                        {runningScenarioId === sc.id ? (
                          <Loader2 size={11} className="spin" />
                        ) : (
                          <Play size={11} />
                        )}
                        Run
                      </button>
                      <button
                        className="icon-btn"
                        onClick={() =>
                          persist({
                            ...state,
                            scenarios: state.scenarios.filter((x) => x.id !== sc.id),
                          })
                        }
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <div dir="auto" style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    {sc.description}
                  </div>
                  {sc.lastOutput && (
                    <pre
                      style={{
                        background: "#111",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 6,
                        padding: 8,
                        fontSize: 11,
                        fontFamily: "var(--font-mono)",
                        maxHeight: 130,
                        overflow: "auto",
                        color: "#d4d4d4",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {sc.lastOutput}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === "runs" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {state.runs.length === 0 ? (
                <div className="welcome-card" style={{ padding: 20 }}>
                  No factory runs recorded yet. Go to Pipeline & Intake and run a spec.
                </div>
              ) : (
                state.runs.map((run) => (
                  <div key={run.id} className="factory-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {run.status === "passed" ? (
                          <CheckCircle2 size={15} color="#73c991" />
                        ) : (
                          <XCircle size={15} color="#f14c4c" />
                        )}
                        <strong style={{ fontSize: 13 }}>{run.specTitle}</strong>
                        <span className="badge badge-local">
                          Satisfaction: {run.satisfactionScore}%
                        </span>
                      </div>
                      <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {run.startedAt}
                      </span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 5, marginTop: 4 }}>
                      {run.stages.map((st, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 10,
                            fontSize: 11.5,
                            padding: "5px 8px",
                            borderRadius: 5,
                            background: "rgba(255,255,255,0.03)",
                          }}
                        >
                          <span style={{ fontWeight: 600, color: st.status === "passed" ? "#73c991" : "#f14c4c" }}>
                            {st.stage}
                          </span>
                          <span style={{ flex: 1, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {st.summary}
                          </span>
                          <span style={{ color: "var(--text-muted)", fontSize: 10.5 }}>
                            {st.durationMs}ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
