import {
  Files,
  Search,
  GitBranch,
  Bot,
  History,
  Puzzle,
  Settings,
  Terminal,
  Zap,
} from "lucide-react";
import { useIdeStore } from "../store/useIdeStore";

export function ActivityBar() {
  const {
    sidebarOpen,
    sidebarView,
    appMode,
    setAppMode,
    toggleSidebar,
    toggleBottomPanel,
    setSettingsOpen,
    gitSummary,
    scanSessions,
    refreshSkills,
  } = useIdeStore();

  const isActive = (view: string) => sidebarOpen && sidebarView === view;

  return (
    <aside className="activitybar">
      <div className="activity-group">
        <button
          className={`activity-btn ${isActive("explorer") ? "active" : ""}`}
          onClick={() => toggleSidebar("explorer")}
          title="Explorer (Ctrl+Shift+E)"
        >
          <Files size={19} strokeWidth={1.6} />
        </button>
        <button
          className={`activity-btn ${isActive("search") ? "active" : ""}`}
          onClick={() => toggleSidebar("search")}
          title="Search (Ctrl+Shift+F)"
        >
          <Search size={19} strokeWidth={1.6} />
        </button>
        <button
          className={`activity-btn ${isActive("git") ? "active" : ""}`}
          onClick={() => toggleSidebar("git")}
          title={`Source Control (${gitSummary.changes.length} changes)`}
        >
          <GitBranch size={19} strokeWidth={1.6} />
        </button>
        <button
          className={`activity-btn ${isActive("sessions") ? "active" : ""}`}
          onClick={() => {
            scanSessions();
            toggleSidebar("sessions");
          }}
          title="Saved Racore++ Sessions"
        >
          <History size={19} strokeWidth={1.6} />
        </button>
        <button
          className={`activity-btn ${isActive("agents") ? "active" : ""}`}
          onClick={() => toggleSidebar("agents")}
          title="AI Agents (ACP / CLI / Local / API)"
        >
          <Bot size={19} strokeWidth={1.6} />
        </button>
        <button
          className={`activity-btn ${isActive("skills") ? "active" : ""}`}
          onClick={() => {
            refreshSkills();
            toggleSidebar("skills");
          }}
          title="Skills Marketplace"
        >
          <Puzzle size={19} strokeWidth={1.6} />
        </button>
        <button
          className={`activity-btn ${appMode === "gorkbot" ? "active" : ""}`}
          onClick={() => setAppMode("gorkbot")}
          title="GorkBot — Proactive Self-Improving Agent Mode"
          style={{ color: "#c586c0" }}
        >
          <Zap size={19} strokeWidth={1.8} />
        </button>
      </div>

      <div className="activity-group">
        <button
          className="activity-btn"
          onClick={() => toggleBottomPanel("terminal")}
          title="Toggle Terminal (Ctrl+`)"
        >
          <Terminal size={18} strokeWidth={1.6} />
        </button>
        <button
          className="activity-btn"
          onClick={() => setSettingsOpen(true)}
          title="Settings (Ctrl+,)"
        >
          <Settings size={18} strokeWidth={1.6} />
        </button>
      </div>
    </aside>
  );
}
