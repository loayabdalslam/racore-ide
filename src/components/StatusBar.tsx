import { GitBranch, Radio } from "lucide-react";
import { ProviderIcon } from "../lib/icons";
import { useIdeStore } from "../store/useIdeStore";

export function StatusBar() {
  const {
    gitSummary,
    tabs,
    activeTabPath,
    cursorPos,
    aiConfig,
    aiUsage,
    followLiveFiles,
    setFollowLiveFiles,
    liveChanges,
    setSettingsOpen,
  } = useIdeStore();

  const activeTab = tabs.find((t) => t.path === activeTabPath);
  const activeProfile =
    aiConfig.profiles.find((p) => p.id === aiConfig.activeProfileId) ??
    aiConfig.profiles[0];
  const usageEntry = activeProfile ? aiUsage[activeProfile.id] : undefined;
  const fmtTok = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(1)}k tok` : `${n} tok`;

  return (
    <footer className="statusbar">
      <div className="status-group">
        <div className="status-item">
          <GitBranch size={11} />
          <span>{gitSummary.isRepo ? gitSummary.branch : "no-git"}</span>
        </div>
        {gitSummary.changes.length > 0 && (
          <div className="status-item">
            <span>{gitSummary.changes.length} changed</span>
          </div>
        )}
      </div>

      <div className="status-group">
        {activeTab && (
          <>
            <div className="status-item">
              Ln {cursorPos.line}, Col {cursorPos.col}
            </div>
            <div className="status-item">UTF-8</div>
            <div className="status-item" style={{ textTransform: "uppercase" }}>
              {activeTab.language}
            </div>
          </>
        )}
        <div
          className="status-item"
          onClick={() => setFollowLiveFiles(!followLiveFiles)}
          title="Auto-switch to files being written in real time"
          style={{ color: followLiveFiles ? "#4ec9b0" : undefined }}
        >
          <Radio size={11} />
          <span>
            {followLiveFiles ? "Live Follow ON" : "Live Follow OFF"}
            {liveChanges.length > 0 ? ` (${liveChanges.length})` : ""}
          </span>
        </div>
        <div
          className="status-item"
          onClick={() => setSettingsOpen(true)}
          title="Configure AI Backend"
        >
          <span className="status-dot" />
          <ProviderIcon name={`${activeProfile?.name ?? ""} ${activeProfile?.model ?? ""} ${activeProfile?.command ?? ""}`} size={12} />
          <span>
            {activeProfile?.name} ({activeProfile?.kind.toUpperCase()})
            {usageEntry ? ` · ${fmtTok(usageEntry.totalTokens)}` : ""}
          </span>
        </div>
      </div>
    </footer>
  );
}
