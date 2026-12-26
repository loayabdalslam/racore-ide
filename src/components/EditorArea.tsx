import { useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import {
  X,
  FolderOpen,
  Search,
  Sparkles,
  Terminal,
  ChevronRight,
  Save,
  Eye,
  Code2,
} from "lucide-react";
import {
  CURSOR_DARK_THEME_NAME,
  defineCursorDarkTheme,
} from "../lib/cursorTheme";
import { FileIcon, RacoreLogo } from "../lib/icons";
import { useIdeStore } from "../store/useIdeStore";
import { detectPreviewKind, FilePreviewer } from "./FilePreviewer";

export function EditorArea() {
  const [previewToggle, setPreviewToggle] = useState<Record<string, boolean>>({});
  const {
    tabs,
    activeTabPath,
    workspaceRoot,
    themeId,
    setActiveTab,
    closeTab,
    updateTabContent,
    saveActiveTab,
    setCursorPos,
    openWorkspaceFolder,
    setCommandPaletteMode,
    toggleAiPane,
    toggleBottomPanel,
    setInlineEditOpen,
  } = useIdeStore();

  const activeTab = tabs.find((t) => t.path === activeTabPath);
  const previewKind = activeTab ? detectPreviewKind(activeTab.name) : "text";
  const isAlwaysPreview =
    previewKind === "image" ||
    previewKind === "video" ||
    previewKind === "audio" ||
    previewKind === "pdf" ||
    previewKind === "binary";
  const isToggleablePreview =
    previewKind === "markdown" || previewKind === "html" || previewKind === "svg";
  const showPreview =
    activeTab &&
    (isAlwaysPreview || (isToggleablePreview && Boolean(previewToggle[activeTab.path])));

  const handleMount: OnMount = (editor, monaco) => {
    defineCursorDarkTheme(monaco);
    monaco.editor.setTheme(themeId === "light-minimal" ? "vs" : CURSOR_DARK_THEME_NAME);
    editor.onDidChangeCursorPosition((e) => {
      setCursorPos(e.position.lineNumber, e.position.column);
    });
  };

  const relativePath =
    activeTab && workspaceRoot
      ? activeTab.path
          .replace(workspaceRoot, "")
          .replace(/^[/\\]+/, "")
          .split(/[/\\]/)
      : activeTab
        ? [activeTab.name]
        : [];

  return (
    <section className="editor-container">
      {tabs.length > 0 && (
        <div className="tabbar">
          {tabs.map((tab) => {
            const active = tab.path === activeTabPath;
            return (
              <div
                key={tab.path}
                className={`editor-tab ${active ? "active" : ""}`}
                onClick={() => setActiveTab(tab.path)}
                title={tab.path}
              >
                <FileIcon name={tab.name} size={13} />
                <span className="tab-label">{tab.name}</span>
                {tab.dirty ? (
                  <span
                    className="tab-dirty-dot"
                    title="Unsaved changes"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tab.path);
                    }}
                  />
                ) : (
                  <button
                    className="tab-close"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tab.path);
                    }}
                    title="Close Tab"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeTab && (
        <div className="breadcrumbs">
          <div className="breadcrumb-path">
            {relativePath.map((seg, i) => (
              <span
                key={`${seg}-${i}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  color:
                    i === relativePath.length - 1
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                }}
              >
                {i > 0 && <ChevronRight size={11} />}
                {seg}
              </span>
            ))}
          </div>
          <div className="breadcrumb-actions">
            {isToggleablePreview && (
              <button
                className="inline-edit-chip"
                onClick={() =>
                  setPreviewToggle((m) => ({
                    ...m,
                    [activeTab.path]: !m[activeTab.path],
                  }))
                }
                title="Toggle Live Preview / Code"
              >
                {showPreview ? <Code2 size={11} /> : <Eye size={11} />}
                {showPreview ? "Code" : "Preview"}
              </button>
            )}
            {!isAlwaysPreview && (
              <button
                className="inline-edit-chip"
                onClick={() => setInlineEditOpen(true)}
                title="Inline AI Edit (Ctrl+K)"
              >
                <Sparkles size={11} /> Edit <span className="kbd">Ctrl+K</span>
              </button>
            )}
            {activeTab.dirty && (
              <button
                className="inline-edit-chip"
                onClick={() => saveActiveTab()}
                title="Save (Ctrl+S)"
              >
                <Save size={11} /> Save
              </button>
            )}
          </div>
        </div>
      )}

      <div className="editor-body">
        {activeTab ? (
          showPreview ? (
            <FilePreviewer
              path={activeTab.path}
              name={activeTab.name}
              textContent={activeTab.content}
              kind={previewKind}
            />
          ) : (
            <Editor
            height="100%"
            path={activeTab.path}
            language={activeTab.language}
            value={activeTab.content}
            theme={themeId === "light-minimal" ? "vs" : CURSOR_DARK_THEME_NAME}
            onMount={handleMount}
            beforeMount={(monaco) => defineCursorDarkTheme(monaco)}
            onChange={(value) => updateTabContent(activeTab.path, value ?? "")}
            options={{
              fontFamily:
                '"JetBrains Mono", "Cascadia Code", "Fira Code", Consolas, monospace',
              fontSize: 13,
              lineHeight: 20,
              fontLigatures: true,
              minimap: { enabled: true, scale: 1 },
              scrollBeyondLastLine: false,
              smoothScrolling: true,
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
              padding: { top: 10 },
              automaticLayout: true,
              renderLineHighlight: "line",
              bracketPairColorization: { enabled: true },
              tabSize: 2,
            }}
          />
          )
        ) : (
          <div className="welcome-screen">
            <div className="welcome-logo">
              <RacoreLogo size={48} />
              <div className="welcome-title">Racore++</div>
              <div className="welcome-subtitle">
                Rust + Tauri + React AI Code Editor · API · Local · CLI · ACP
              </div>
            </div>
            <div className="welcome-grid">
              <button
                className="welcome-card"
                onClick={() => openWorkspaceFolder()}
              >
                <div className="welcome-card-title">
                  <FolderOpen size={14} color="#4f9cf9" /> Open Project
                </div>
                <div className="welcome-card-desc">
                  Browse local repository files
                </div>
              </button>
              <button
                className="welcome-card"
                onClick={() => setCommandPaletteMode("files")}
              >
                <div className="welcome-card-title">
                  <Search size={14} color="#4ec9b0" /> Quick Open
                </div>
                <div className="welcome-card-desc">Jump to any file (Ctrl+P)</div>
              </button>
              <button className="welcome-card" onClick={() => toggleAiPane()}>
                <div className="welcome-card-title">
                  <Sparkles size={14} color="#c586c0" /> AI Composer
                </div>
                <div className="welcome-card-desc">
                  Chat with API, Local, CLI, or ACP
                </div>
              </button>
              <button
                className="welcome-card"
                onClick={() => toggleBottomPanel("terminal")}
              >
                <div className="welcome-card-title">
                  <Terminal size={14} color="#dcdcaa" /> Terminal
                </div>
                <div className="welcome-card-desc">
                  Run PowerShell commands (Ctrl+`)
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
