import { useRef, useState, useEffect } from "react";
import {
  ArrowUp,
  Plus,
  Settings,
  Sparkles,
  Copy,
  Check,
  FileCode2,
  Loader2,
  Trash2,
} from "lucide-react";
import { useIdeStore } from "../store/useIdeStore";
import { ProviderIcon } from "../lib/icons";
import type { AiMode, ThinkingLevel } from "../types/ide";
import { StreamDetails } from "./StreamDetails";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface CodeSegment {
  type: "text" | "code";
  lang?: string;
  content: string;
}

function parseMessageContent(raw: string): CodeSegment[] {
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

function CodeBlock({
  lang,
  content,
  onApply,
  canApply,
}: {
  lang: string;
  content: string;
  onApply: () => void;
  canApply: boolean;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="ai-code-block">
      <div className="ai-code-header">
        <span>{lang}</span>
        <div className="ai-code-actions">
          {canApply && (
            <button
              className="menu-btn"
              style={{ fontSize: 10.5, padding: "2px 6px", color: "#4f9cf9" }}
              onClick={onApply}
              title="Replace active editor file with this code"
            >
              Apply
            </button>
          )}
          <button
            className="menu-btn"
            style={{ fontSize: 10.5, padding: "2px 6px", display: "inline-flex", alignItems: "center", gap: 3 }}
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
      </div>
      <pre className="ai-code-pre">{content}</pre>
    </div>
  );
}

export function AiPane() {
  const {
    tabs,
    activeTabPath,
    aiConfig,
    providerModels,
    fetchModelsForProfile,
    updateAiProfile,
    aiMode,
    aiMessages,
    aiLoading,
    setAiMode,
    setActiveAiProfile,
    sendChatMessage,
    clearChat,
    applyCodeToActiveTab,
    setSettingsOpen,
  } = useIdeStore();

  const [prompt, setPrompt] = useState("");
  const [includeFile, setIncludeFile] = useState(true);
  const [fetchingModels, setFetchingModels] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeTab = tabs.find((t) => t.path === activeTabPath);
  const activeProfile =
    aiConfig.profiles.find((p) => p.id === aiConfig.activeProfileId) ??
    aiConfig.profiles[0];

  useEffect(() => {
    if (aiConfig.activeProfileId && !providerModels[aiConfig.activeProfileId]) {
      fetchModelsForProfile(aiConfig.activeProfileId).catch(() => {});
    }
  }, [aiConfig.activeProfileId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [aiMessages, aiLoading]);

  const handleSend = async () => {
    const text = prompt.trim();
    if (!text || aiLoading) return;
    setPrompt("");
    await sendChatMessage(text, includeFile);
  };

  return (
    <aside className="ai-pane">
      <div className="ai-header">
        <div className="ai-title">
          <Sparkles size={13} color="#4f9cf9" />
          <span>Composer</span>
        </div>
        <div className="sidebar-actions">
          <button
            className="icon-btn"
            onClick={() => clearChat()}
            title="New Chat"
          >
            <Plus size={14} />
          </button>
          <button
            className="icon-btn"
            onClick={() => clearChat()}
            title="Clear Conversation"
          >
            <Trash2 size={13} />
          </button>
          <button
            className="icon-btn"
            onClick={() => setSettingsOpen(true)}
            title="Configure API, Local, CLI & ACP Backends"
          >
            <Settings size={13} />
          </button>
        </div>
      </div>

      <div className="ai-messages">
        {aiMessages.length === 0 ? (
          <div className="ai-empty">
            <Sparkles size={28} color="#3a3a3a" />
            <div style={{ color: "var(--text-secondary)", fontWeight: 500 }}>
              Ask anything or build with AI
            </div>
            <div style={{ fontSize: 11.5, maxWidth: 260 }}>
              Switch seamlessly between <strong>API</strong> (OpenAI, Anthropic, OpenRouter),{" "}
              <strong>Local</strong> (Ollama), <strong>CLI</strong> (Claude Code, Codex, Gemini), and{" "}
              <strong>ACP</strong> agents.
            </div>
          </div>
        ) : (
          aiMessages.map((msg) => (
            <div key={msg.id} className="ai-msg">
              {msg.role === "user" ? (
                <div className="ai-msg-user" dir="auto" style={{ textAlign: "start" }}>{msg.content}</div>
              ) : (
                <div
                  className="ai-msg-assistant"
                  style={msg.isError ? { color: "#f48771" } : undefined}
                >
                  {msg.backendLabel && (
                    <div className="ai-msg-meta" style={{ marginBottom: 4 }}>
                      <ProviderIcon name={msg.backendLabel} size={13} />
                      <span>{msg.backendLabel}</span>
                      <span>· {msg.createdAt}</span>
                    </div>
                  )}
                  <StreamDetails msg={msg} />
                  <MarkdownRenderer
                    content={msg.content}
                    canApply={Boolean(activeTab)}
                    onApply={(code) => applyCodeToActiveTab(code)}
                  />
                </div>
              )}
            </div>
          ))
        )}
        {aiLoading && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "var(--text-muted)",
              fontSize: 12,
            }}
          >
            <Loader2 size={13} className="spin" /> Thinking...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="ai-composer-wrap">
        <div className="ai-composer-box">
          {activeTab && (
            <div className="ai-context-row">
              <button
                className="context-chip"
                onClick={() => setIncludeFile((v) => !v)}
                style={
                  includeFile
                    ? {
                        borderColor: "var(--border-focus)",
                        color: "var(--text-primary)",
                      }
                    : { opacity: 0.55 }
                }
                title="Toggle active file context"
              >
                <FileCode2 size={11} />
                <span>{activeTab.name}</span>
              </button>
            </div>
          )}

          <textarea
            className="ai-textarea"
            placeholder="Plan, search, build anything... (Enter to send, Shift+Enter for newline)"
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
                title="AI Mode"
              >
                <option value="agent">Agent</option>
                <option value="ask">Ask</option>
                <option value="plan">Plan</option>
              </select>
              <select
                className="ai-pill-select"
                value={aiConfig.activeProfileId}
                onChange={(e) => setActiveAiProfile(e.target.value)}
                title="Select AI Provider"
              >
                {aiConfig.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.kind.toUpperCase()})
                  </option>
                ))}
              </select>
              {activeProfile && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  <select
                    className="ai-pill-select"
                    style={{ maxWidth: 150 }}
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
                    style={{ width: 20, height: 20 }}
                    onClick={async () => {
                      setFetchingModels(true);
                      await fetchModelsForProfile(activeProfile.id).catch(() => {});
                      setFetchingModels(false);
                    }}
                    title="Fetch models from provider"
                  >
                    <Loader2 size={11} className={fetchingModels ? "spin" : ""} />
                  </button>
                  <select
                    className="ai-pill-select"
                    value={activeProfile.thinkingLevel ?? "medium"}
                    onChange={(e) =>
                      updateAiProfile({
                        ...activeProfile,
                        thinkingLevel: e.target.value as ThinkingLevel,
                      })
                    }
                    title="Thinking Level"
                  >
                    <option value="off">Think: Off</option>
                    <option value="low">Think: Low</option>
                    <option value="medium">Think: Med</option>
                    <option value="high">Think: High</option>
                    <option value="xhigh">Think: XHigh</option>
                  </select>
                </div>
              )}
            </div>

            <button
              className="send-btn"
              onClick={handleSend}
              disabled={aiLoading || !prompt.trim()}
              title="Send Prompt (Enter)"
            >
              <ArrowUp size={14} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
