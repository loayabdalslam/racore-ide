import { useState } from "react";
import { X, Plus, Trash2, RefreshCw, Activity, CheckCircle2, AlertCircle, ExternalLink } from "lucide-react";
import { checkGithubUpdate, fetchLocalModels, testAcpConnection } from "../lib/tauri";
import { IDE_THEMES } from "../lib/themes";
import { APP_LANGUAGES } from "../lib/i18n";
import { ProviderIcon } from "../lib/icons";
import { useIdeStore } from "../store/useIdeStore";
import type { AcpTestResult, AiBackendKind, AiBackendProfile, ThinkingLevel, UpdateCheckResult } from "../types/ide";

type SettingsTab = "backends" | "usage" | "themes" | "permissions" | "updater";

export function SettingsModal() {
  const {
    settingsOpen,
    setSettingsOpen,
    workspaceRoot,
    aiConfig,
    aiUsage,
    resetAiUsage,
    setActiveAiProfile,
    updateAiProfile,
    addAiProfile,
    removeAiProfile,
    detectedCliAgents,
    refreshCliAgents,
    themeId,
    setTheme,
    language,
    setLanguage,
    permissionPolicy,
    updatePermissionPolicy,
    githubRepo,
    setGithubRepo,
  } = useIdeStore();

  const [tab, setTab] = useState<SettingsTab>("backends");
  const [selectedId, setSelectedId] = useState(aiConfig.activeProfileId);
  const [localModels, setLocalModels] = useState<string[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [acpTesting, setAcpTesting] = useState(false);
  const [acpResult, setAcpResult] = useState<AcpTestResult | null>(null);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [updateError, setUpdateError] = useState("");

  if (!settingsOpen) return null;

  const selected =
    aiConfig.profiles.find((p) => p.id === selectedId) ?? aiConfig.profiles[0];

  const handlePatch = (patch: Partial<AiBackendProfile>) => {
    updateAiProfile({ ...selected, ...patch });
  };

  const handleAdd = async (kind: AiBackendKind) => {
    const id = `${kind}-${Date.now().toString(36)}`;
    const profile: AiBackendProfile = {
      id,
      name: `New ${kind.toUpperCase()} Backend`,
      kind,
      protocol: kind === "api" || kind === "local" ? "openai" : "custom",
      baseUrl:
        kind === "local"
          ? "http://localhost:11434/v1"
          : kind === "api"
            ? "https://api.openai.com/v1"
            : "",
      apiKey: "",
      model: kind === "local" ? "qwen2.5-coder:7b" : "gpt-4.1",
      command: kind === "cli" ? "claude" : kind === "acp" ? "npx" : "",
      args: kind === "cli" ? ["-p"] : [],
    };
    await addAiProfile(profile);
    setSelectedId(id);
  };

  const handlePresetAcp = async (name: string, command: string, args: string[]) => {
    const id = `acp-${name.toLowerCase().replace(/\s+/g, "-")}-${Date.now().toString(36)}`;
    await addAiProfile({
      id,
      name,
      kind: "acp",
      protocol: "custom",
      baseUrl: "",
      apiKey: "",
      model: "acp",
      command,
      args,
    });
    setSelectedId(id);
    setAcpResult(null);
  };

  const handleTestAcp = async () => {
    setAcpTesting(true);
    setAcpResult(null);
    try {
      const res = await testAcpConnection({
        command: selected.command,
        args: selected.args,
        cwd: workspaceRoot || ".",
      });
      setAcpResult(res);
    } catch (e) {
      setAcpResult({
        ok: false,
        latencyMs: 0,
        protocolVersion: "",
        agentInfo: selected.command,
        capabilities: "",
        message: String(e),
      });
    } finally {
      setAcpTesting(false);
    }
  };

  const handleFetchOllama = async () => {
    setFetchingModels(true);
    try {
      const models = await fetchLocalModels(
        selected.baseUrl || "http://localhost:11434"
      );
      setLocalModels(models);
    } catch {
      setLocalModels([]);
    } finally {
      setFetchingModels(false);
    }
  };

  const handleCheckUpdates = async () => {
    setUpdateChecking(true);
    setUpdateError("");
    setUpdateResult(null);
    try {
      const res = await checkGithubUpdate(githubRepo);
      setUpdateResult(res);
    } catch (e) {
      setUpdateError(String(e));
    } finally {
      setUpdateChecking(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span>Racore++ Settings</span>
            <div style={{ display: "flex", gap: 4 }}>
              {(
                [
                  ["backends", "AI & ACP"],
                  ["usage", "Usage"],
                  ["themes", "Themes"],
                  ["permissions", "Permissions"],
                  ["updater", "Updater"],
                ] as [SettingsTab, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  className={tab === k ? "primary-btn" : "secondary-btn"}
                  style={{ padding: "3px 10px", fontSize: 11.5 }}
                  onClick={() => setTab(k)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button className="icon-btn" onClick={() => setSettingsOpen(false)}>
            <X size={15} />
          </button>
        </div>

        {tab === "backends" && (
          <div className="settings-body">
            <nav className="settings-nav">
              {aiConfig.profiles.map((p) => (
                <button
                  key={p.id}
                  className={`settings-nav-item ${selected?.id === p.id ? "active" : ""}`}
                  onClick={() => {
                    setSelectedId(p.id);
                    setAcpResult(null);
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 7, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <ProviderIcon name={`${p.name} ${p.model} ${p.command}`} size={14} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
                  </span>
                  <span className={`badge badge-${p.kind}`}>{p.kind}</span>
                </button>
              ))}

              <div
                style={{
                  borderTop: "1px solid var(--border-subtle)",
                  marginTop: 8,
                  paddingTop: 8,
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 4,
                }}
              >
                <button className="secondary-btn" style={{ fontSize: 11, padding: "4px 6px" }} onClick={() => handleAdd("api")}>
                  <Plus size={11} /> API
                </button>
                <button className="secondary-btn" style={{ fontSize: 11, padding: "4px 6px" }} onClick={() => handleAdd("local")}>
                  <Plus size={11} /> Local
                </button>
                <button className="secondary-btn" style={{ fontSize: 11, padding: "4px 6px" }} onClick={() => handleAdd("cli")}>
                  <Plus size={11} /> CLI
                </button>
                <button className="secondary-btn" style={{ fontSize: 11, padding: "4px 6px" }} onClick={() => handleAdd("acp")}>
                  <Plus size={11} /> ACP
                </button>
              </div>
            </nav>

            {selected && (
              <div className="settings-content">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <ProviderIcon name={`${selected.name} ${selected.model} ${selected.command}`} size={18} />
                    <span className={`badge badge-${selected.kind}`}>{selected.kind}</span>
                    <strong>{selected.name}</strong>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="primary-btn" onClick={() => setActiveAiProfile(selected.id)}>
                      {aiConfig.activeProfileId === selected.id ? "Active" : "Set Active"}
                    </button>
                    <button className="secondary-btn" onClick={() => removeAiProfile(selected.id)} title="Delete profile">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">Profile Name</label>
                  <input className="dark-input" value={selected.name} onChange={(e) => handlePatch({ name: e.target.value })} />
                </div>

                <div className="field-group">
                  <label className="field-label">Thinking / Reasoning Level</label>
                  <select
                    className="dark-input"
                    value={selected.thinkingLevel ?? "medium"}
                    onChange={(e) => handlePatch({ thinkingLevel: e.target.value as ThinkingLevel })}
                  >
                    <option value="off">Off (Fastest)</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium (Balanced)</option>
                    <option value="high">High (Deep Reasoning)</option>
                    <option value="xhigh">XHigh (Exhaustive)</option>
                  </select>
                </div>

                {(selected.kind === "api" || selected.kind === "local") && (
                  <>
                    <div className="field-group">
                      <label className="field-label">Protocol</label>
                      <select
                        className="dark-input"
                        value={selected.protocol}
                        onChange={(e) => handlePatch({ protocol: e.target.value as AiBackendProfile["protocol"] })}
                      >
                        <option value="openai">OpenAI-Compatible (/chat/completions)</option>
                        <option value="anthropic">Anthropic Messages API (/messages)</option>
                      </select>
                    </div>
                    <div className="field-group">
                      <label className="field-label">Base URL</label>
                      <input className="dark-input" value={selected.baseUrl} onChange={(e) => handlePatch({ baseUrl: e.target.value })} />
                    </div>
                    {selected.kind === "api" && (
                      <div className="field-group">
                        <label className="field-label">API Key</label>
                        <input type="password" className="dark-input" value={selected.apiKey} onChange={(e) => handlePatch({ apiKey: e.target.value })} placeholder="sk-..." />
                      </div>
                    )}
                    <div className="field-group">
                      <label className="field-label">Model</label>
                      <div style={{ display: "flex", gap: 6 }}>
                        <input className="dark-input" value={selected.model} onChange={(e) => handlePatch({ model: e.target.value })} />
                        {selected.kind === "local" && (
                          <button className="secondary-btn" onClick={handleFetchOllama} disabled={fetchingModels}>
                            <RefreshCw size={12} className={fetchingModels ? "spin" : ""} /> Detect
                          </button>
                        )}
                      </div>
                      {localModels.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
                          {localModels.map((m) => (
                            <button key={m} className="context-chip" onClick={() => handlePatch({ model: m })}>
                              {m}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {(selected.kind === "cli" || selected.kind === "acp") && (
                  <>
                    <div className="field-group">
                      <label className="field-label">Model Display Name (shown in chat & selectors)</label>
                      <input
                        className="dark-input"
                        value={selected.model}
                        onChange={(e) => handlePatch({ model: e.target.value })}
                        placeholder="e.g. gemini-2.5-pro / claude-sonnet-4 / gpt-5-codex"
                      />
                    </div>
                    <div className="field-group">
                      <label className="field-label">
                        {selected.kind === "acp" ? "ACP Script Command / HTTP Endpoint" : "CLI Agent Executable"}
                      </label>
                      <input
                        className="dark-input"
                        value={selected.command}
                        onChange={(e) => handlePatch({ command: e.target.value })}
                        placeholder="npx / claude / codex / goose / agy / http://..."
                      />
                    </div>
                    <div className="field-group">
                      <label className="field-label">Arguments (space-separated)</label>
                      <input
                        className="dark-input"
                        value={selected.args.join(" ")}
                        onChange={(e) =>
                          handlePatch({ args: e.target.value.split(" ").map((s) => s.trim()).filter(Boolean) })
                        }
                      />
                    </div>

                    {selected.kind === "acp" && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          <button className="secondary-btn" style={{ fontSize: 11 }} onClick={() => handlePresetAcp("Claude Code ACP", "npx", ["-y", "@zed-industries/claude-code-acp"])}>
                            <ProviderIcon name="claude" size={13} /> Claude ACP
                          </button>
                          <button className="secondary-btn" style={{ fontSize: 11 }} onClick={() => handlePresetAcp("Codex ACP", "npx", ["-y", "@zed-industries/codex-acp"])}>
                            <ProviderIcon name="codex" size={13} /> Codex ACP
                          </button>
                          <button className="secondary-btn" style={{ fontSize: 11 }} onClick={() => handlePresetAcp("Goose ACP", "goose", ["acp"])}>
                            <ProviderIcon name="goose" size={13} /> Goose ACP
                          </button>
                          <button className="secondary-btn" style={{ fontSize: 11 }} onClick={() => handlePresetAcp("Antigravity ACP", "agy", ["acp"])}>
                            <ProviderIcon name="gemini" size={13} /> Antigravity ACP
                          </button>
                        </div>

                        <button className="primary-btn" onClick={handleTestAcp} disabled={acpTesting} style={{ alignSelf: "flex-start" }}>
                          <Activity size={13} className={acpTesting ? "spin" : ""} />
                          {acpTesting ? "Testing ACP Handshake & Network..." : "Test ACP Connection"}
                        </button>

                        {acpResult && (
                          <div
                            style={{
                              padding: 10,
                              borderRadius: 6,
                              background: acpResult.ok ? "rgba(78,201,176,0.1)" : "rgba(241,76,76,0.1)",
                              border: `1px solid ${acpResult.ok ? "#4ec9b0" : "#f14c4c"}`,
                              fontSize: 12,
                              display: "flex",
                              flexDirection: "column",
                              gap: 4,
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                              {acpResult.ok ? <CheckCircle2 size={14} color="#4ec9b0" /> : <AlertCircle size={14} color="#f14c4c" />}
                              <span>{acpResult.message}</span>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                              Latency: <strong>{acpResult.latencyMs}ms</strong> · Protocol: <strong>{acpResult.protocolVersion || "n/a"}</strong> · Agent: <strong>{acpResult.agentInfo}</strong>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        Detected CLI: {detectedCliAgents.filter((c) => c.installed).map((c) => c.command).join(", ") || "none"}
                      </span>
                      <button className="secondary-btn" onClick={() => refreshCliAgents()}>
                        Re-scan
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "usage" && (
          <div className="settings-content">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: 14 }}>AI Usage & Token Consumption</h3>
              <button className="secondary-btn" onClick={() => resetAiUsage()}>
                <Trash2 size={12} /> Reset Usage
              </button>
            </div>
            {Object.keys(aiUsage).length === 0 ? (
              <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                No usage recorded yet. Send a message with any AI provider to start tracking tokens & requests.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {Object.values(aiUsage)
                  .sort((a, b) => b.totalTokens - a.totalTokens)
                  .map((u) => {
                    const maxTok = Math.max(
                      1,
                      ...Object.values(aiUsage).map((x) => x.totalTokens)
                    );
                    const pct = Math.round((u.totalTokens / maxTok) * 100);
                    return (
                      <div
                        key={u.profileId}
                        style={{
                          padding: 12,
                          borderRadius: 8,
                          background: "var(--bg-card)",
                          border: "1px solid var(--border-default)",
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                            <ProviderIcon name={`${u.name} ${u.model}`} size={16} />
                            <strong>{u.name}</strong>
                            <span className="badge badge-api">{u.model}</span>
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>
                            {u.totalTokens.toLocaleString()} tokens
                          </span>
                        </div>
                        <div style={{ height: 6, borderRadius: 999, background: "var(--bg-hover)", overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${pct}%`, background: "var(--accent-blue)", borderRadius: 999 }} />
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", display: "flex", gap: 14 }}>
                          <span>Requests: {u.requests}</span>
                          <span>In: {u.inputTokens.toLocaleString()}</span>
                          <span>Out: {u.outputTokens.toLocaleString()}</span>
                          <span>Last: {u.lastUsed}</span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {tab === "themes" && (
          <div className="settings-content">
            <h3 style={{ fontSize: 14 }}>Language & Text Direction (LTR / RTL)</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8, marginBottom: 8 }}>
              {APP_LANGUAGES.map((l) => {
                const active = l.code === language;
                return (
                  <button
                    key={l.code}
                    className={active ? "primary-btn" : "secondary-btn"}
                    style={{ justifyContent: "space-between", padding: "7px 10px" }}
                    onClick={() => setLanguage(l.code)}
                  >
                    <span>{l.nativeName}</span>
                    <span className="badge badge-api" style={{ fontSize: 9.5 }}>
                      {l.dir.toUpperCase()}
                    </span>
                  </button>
                );
              })}
            </div>

            <h3 style={{ fontSize: 14 }}>System Design Themes</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 10 }}>
              {IDE_THEMES.map((t) => {
                const active = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id)}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: `1.5px solid ${active ? "var(--accent-blue)" : "var(--border-default)"}`,
                      background: t.monacoBg,
                      color: t.monacoFg,
                      textAlign: "left",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong style={{ fontSize: 12.5 }}>{t.name}</strong>
                      {active && <span className="badge badge-api">Active</span>}
                    </div>
                    <div style={{ display: "flex", gap: 5 }}>
                      <span style={{ width: 18, height: 10, borderRadius: 3, background: t.vars["--bg-workbench"] }} />
                      <span style={{ width: 18, height: 10, borderRadius: 3, background: t.vars["--accent-blue"] }} />
                      <span style={{ width: 18, height: 10, borderRadius: 3, background: "#4ec9b0" }} />
                      <span style={{ width: 18, height: 10, borderRadius: 3, background: "#c586c0" }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === "permissions" && (
          <div className="settings-content">
            <h3 style={{ fontSize: 14 }}>Workspace Permissions & Security</h3>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={permissionPolicy.askBeforeShell}
                onChange={(e) => updatePermissionPolicy({ askBeforeShell: e.target.checked })}
              />
              Ask before running shell commands in terminal
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={permissionPolicy.askBeforeAcpSpawn}
                onChange={(e) => updatePermissionPolicy({ askBeforeAcpSpawn: e.target.checked })}
              />
              Ask before spawning external ACP agent scripts
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={permissionPolicy.askBeforeSkillInstall}
                onChange={(e) => updatePermissionPolicy({ askBeforeSkillInstall: e.target.checked })}
              />
              Ask before installing skills into a project
            </label>

            <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
              <div className="field-label" style={{ marginBottom: 6 }}>
                Trusted Workspaces ({permissionPolicy.trustedWorkspaces.length})
              </div>
              {permissionPolicy.trustedWorkspaces.length === 0 ? (
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  No workspaces permanently trusted yet.
                </div>
              ) : (
                permissionPolicy.trustedWorkspaces.map((ws) => (
                  <div key={ws} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0", fontSize: 12 }}>
                    <span>{ws}</span>
                    <button
                      className="secondary-btn"
                      style={{ fontSize: 11, padding: "2px 8px" }}
                      onClick={() =>
                        updatePermissionPolicy({
                          trustedWorkspaces: permissionPolicy.trustedWorkspaces.filter((x) => x !== ws),
                        })
                      }
                    >
                      Revoke
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "updater" && (
          <div className="settings-content">
            <h3 style={{ fontSize: 14 }}>GitHub Releases Auto-Updater</h3>
            <div className="field-group">
              <label className="field-label">GitHub Repository (owner/repo)</label>
              <input
                className="dark-input"
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                placeholder="loayabdalslam/racore-ide"
              />
            </div>
            <button className="primary-btn" onClick={handleCheckUpdates} disabled={updateChecking} style={{ alignSelf: "flex-start" }}>
              <RefreshCw size={13} className={updateChecking ? "spin" : ""} />
              Check for Updates
            </button>
            {updateError && <div style={{ color: "#f48771", fontSize: 12 }}>{updateError}</div>}
            {updateResult && (
              <div style={{ padding: 12, borderRadius: 8, background: "var(--bg-card)", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>
                  {updateResult.updateAvailable
                    ? `Update available: ${updateResult.latestVersion} (current: v${updateResult.currentVersion})`
                    : `You're up to date (v${updateResult.currentVersion})`}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", whiteSpace: "pre-wrap" }}>
                  {updateResult.releaseNotes}
                </div>
                {updateResult.releaseUrl && (
                  <a
                    href={updateResult.releaseUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "var(--accent-blue)", fontSize: 12, display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    Open GitHub Release <ExternalLink size={12} />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
