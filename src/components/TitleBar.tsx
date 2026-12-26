import {
  Search,
  PanelLeft,
  PanelBottom,
  PanelRight,
  Settings,
  Minus,
  Square,
  X,
} from "lucide-react";
import { RacoreLogo } from "../lib/icons";
import {
  closeWindow,
  minimizeWindow,
  toggleMaximizeWindow,
} from "../lib/tauri";
import { useIdeStore } from "../store/useIdeStore";

export function TitleBar() {
  const {
    workspaceRoot,
    sidebarOpen,
    bottomPanelOpen,
    aiPaneOpen,
    toggleSidebar,
    toggleBottomPanel,
    toggleAiPane,
    setCommandPaletteMode,
    openWorkspaceFolder,
    saveActiveTab,
    setSettingsOpen,
    appMode,
    setAppMode,
  } = useIdeStore();

  const folderName = workspaceRoot
    ? workspaceRoot.split(/[/\\]/).filter(Boolean).pop()
    : "Racore++";

  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="titlebar-left" data-tauri-drag-region>
        <div className="brand-mark">
          <RacoreLogo size={16} />
          <span>Racore++</span>
        </div>
        <div className="menu-strip">
          <button
            className="menu-btn"
            onClick={() => openWorkspaceFolder()}
            title="Open Folder"
          >
            File
          </button>
          <button
            className="menu-btn"
            onClick={() => saveActiveTab()}
            title="Save Active File (Ctrl+S)"
          >
            Save
          </button>
          <button
            className="menu-btn"
            onClick={() => setCommandPaletteMode("commands")}
            title="Command Palette (Ctrl+Shift+P)"
          >
            View
          </button>
          <button
            className="menu-btn"
            onClick={() => toggleBottomPanel("terminal")}
            title="Toggle Terminal (Ctrl+`)"
          >
            Terminal
          </button>
          <button
            className="menu-btn"
            onClick={() => toggleAiPane()}
            title="Toggle AI Composer (Ctrl+L)"
          >
            AI
          </button>
        </div>
      </div>

      <div className="titlebar-center">
        <button
          className="command-center-pill"
          onClick={() => setCommandPaletteMode("files")}
          title="Quick Open Files (Ctrl+P)"
        >
          <Search size={12} />
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {folderName}
          </span>
          <span className="kbd">Ctrl+P</span>
        </button>
      </div>

      <div className="titlebar-right">
        <div className="mode-switcher" title="Duality Mode (Ctrl+Shift+M)">
          <button
            className={`mode-pill ${appMode === "ide" ? "active" : ""}`}
            onClick={() => setAppMode("ide")}
          >
            IDE
          </button>
          <button
            className={`mode-pill ${appMode === "codex" ? "active" : ""}`}
            onClick={() => setAppMode("codex")}
          >
            ROLX
          </button>
          <button
            className={`mode-pill ${appMode === "canvas" ? "active" : ""}`}
            onClick={() => setAppMode("canvas")}
          >
            Canvas
          </button>
          <button
            className={`mode-pill ${appMode === "factory" ? "active" : ""}`}
            onClick={() => setAppMode("factory")}
          >
            Factory
          </button>
        </div>
        <div className="layout-toggles">
          <button
            className={`icon-btn ${sidebarOpen ? "active" : ""}`}
            onClick={() => toggleSidebar()}
            title="Toggle Left Sidebar (Ctrl+B)"
          >
            <PanelLeft size={14} />
          </button>
          <button
            className={`icon-btn ${bottomPanelOpen ? "active" : ""}`}
            onClick={() => toggleBottomPanel()}
            title="Toggle Bottom Panel (Ctrl+`)"
          >
            <PanelBottom size={14} />
          </button>
          <button
            className={`icon-btn ${aiPaneOpen ? "active" : ""}`}
            onClick={() => toggleAiPane()}
            title="Toggle AI Pane (Ctrl+L)"
          >
            <PanelRight size={14} />
          </button>
          <button
            className="icon-btn"
            onClick={() => setSettingsOpen(true)}
            title="Settings (Ctrl+,)"
          >
            <Settings size={14} />
          </button>
        </div>
        <div className="window-controls">
          <button
            className="win-btn"
            onClick={() => minimizeWindow()}
            title="Minimize"
          >
            <Minus size={13} />
          </button>
          <button
            className="win-btn"
            onClick={() => toggleMaximizeWindow()}
            title="Maximize"
          >
            <Square size={11} />
          </button>
          <button
            className="win-btn close"
            onClick={() => closeWindow()}
            title="Close"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </header>
  );
}
