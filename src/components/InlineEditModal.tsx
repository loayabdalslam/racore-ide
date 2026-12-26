import { useState } from "react";
import { Sparkles, Loader2, X } from "lucide-react";
import { sendAiPrompt } from "../lib/tauri";
import { useIdeStore } from "../store/useIdeStore";

export function InlineEditModal() {
  const {
    inlineEditOpen,
    setInlineEditOpen,
    tabs,
    activeTabPath,
    aiConfig,
    workspaceRoot,
    updateTabContent,
  } = useIdeStore();

  const [instruction, setInstruction] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!inlineEditOpen) return null;

  const activeTab = tabs.find((t) => t.path === activeTabPath);
  const profile =
    aiConfig.profiles.find((p) => p.id === aiConfig.activeProfileId) ??
    aiConfig.profiles[0];

  const handleRun = async () => {
    if (!instruction.trim() || !activeTab || loading) return;
    setLoading(true);
    setError("");
    try {
      const reply = await sendAiPrompt({
        profile,
        systemPrompt:
          "You are an inline code editor inside Racore++. Return ONLY the full updated file content with no markdown fences and no explanation.",
        messages: [
          {
            role: "user",
            content: `File: ${activeTab.name}\nInstruction: ${instruction}\n\nCurrent content:\n${activeTab.content}`,
          },
        ],
        cwd: workspaceRoot || ".",
      });
      const cleaned = reply
        .replace(/^```[a-zA-Z0-9_+-]*\n/, "")
        .replace(/\n```$/, "");
      updateTabContent(activeTab.path, cleaned);
      setInstruction("");
      setInlineEditOpen(false);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{ paddingTop: "14vh" }}
      onClick={() => setInlineEditOpen(false)}
    >
      <div
        className="palette-modal"
        style={{ width: "min(520px, 90vw)", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 12,
            color: "var(--text-secondary)",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Sparkles size={13} color="#4f9cf9" />
            Inline Edit {activeTab ? `· ${activeTab.name}` : ""}
          </span>
          <button
            className="icon-btn"
            onClick={() => setInlineEditOpen(false)}
          >
            <X size={13} />
          </button>
        </div>

        <input
          autoFocus
          className="dark-input"
          placeholder={
            activeTab
              ? "Describe the edit (e.g. add error handling, refactor to async)..."
              : "Open a file first to run inline edit"
          }
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleRun();
            if (e.key === "Escape") setInlineEditOpen(false);
          }}
        />

        {error && (
          <div style={{ fontSize: 11.5, color: "#f48771" }}>{error}</div>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
            Backend: {profile?.name} ({profile?.kind.toUpperCase()})
          </span>
          <button
            className="primary-btn"
            onClick={handleRun}
            disabled={!activeTab || loading || !instruction.trim()}
          >
            {loading ? <Loader2 size={12} className="spin" /> : "Apply Edit"}
          </button>
        </div>
      </div>
    </div>
  );
}
