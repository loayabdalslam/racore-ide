import { useMemo, useState } from "react";
import { Search, Terminal } from "lucide-react";
import { FileIcon } from "../lib/icons";
import { useIdeStore } from "../store/useIdeStore";

export function CommandPalette() {
  const {
    commandPaletteMode,
    setCommandPaletteMode,
    flatFiles,
    openFile,
    openWorkspaceFolder,
    saveActiveTab,
    toggleSidebar,
    toggleAiPane,
    toggleBottomPanel,
    setInlineEditOpen,
    setSettingsOpen,
    refreshWorkspace,
  } = useIdeStore();

  const [query, setQuery] = useState("");

  const commands = useMemo(
    () => [
      { id: "open-folder", label: "File: Open Folder...", action: () => openWorkspaceFolder() },
      { id: "save", label: "File: Save Active File", hint: "Ctrl+S", action: () => saveActiveTab() },
      { id: "inline-edit", label: "AI: Inline Edit (Ctrl+K)", hint: "Ctrl+K", action: () => setInlineEditOpen(true) },
      { id: "toggle-ai", label: "View: Toggle AI Composer Pane", hint: "Ctrl+L", action: () => toggleAiPane() },
      { id: "toggle-sidebar", label: "View: Toggle Left Sidebar", hint: "Ctrl+B", action: () => toggleSidebar() },
      { id: "toggle-terminal", label: "View: Toggle Integrated Terminal", hint: "Ctrl+`", action: () => toggleBottomPanel("terminal") },
      { id: "settings", label: "Preferences: Open AI & Backend Settings", hint: "Ctrl+,", action: () => setSettingsOpen(true) },
      { id: "refresh", label: "Explorer: Refresh Workspace", action: () => refreshWorkspace() },
    ],
    [
      openWorkspaceFolder,
      saveActiveTab,
      setInlineEditOpen,
      toggleAiPane,
      toggleSidebar,
      toggleBottomPanel,
      setSettingsOpen,
      refreshWorkspace,
    ]
  );

  if (!commandPaletteMode) return null;

  const q = query.toLowerCase().trim();
  const isCmd = commandPaletteMode === "commands" || q.startsWith(">");
  const cleanQ = q.replace(/^>\s*/, "");

  const filteredFiles = flatFiles
    .filter((f) => f.relativePath.toLowerCase().includes(cleanQ))
    .slice(0, 40);

  const filteredCommands = commands.filter((c) =>
    c.label.toLowerCase().includes(cleanQ)
  );

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        setQuery("");
        setCommandPaletteMode(null);
      }}
    >
      <div className="palette-modal" onClick={(e) => e.stopPropagation()}>
        <div className="palette-input-wrap">
          {isCmd ? (
            <Terminal size={14} color="#8f8f8f" />
          ) : (
            <Search size={14} color="#8f8f8f" />
          )}
          <input
            autoFocus
            className="palette-input"
            placeholder={
              isCmd
                ? "Type a command..."
                : "Search files by name (type > for commands)..."
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setQuery("");
                setCommandPaletteMode(null);
              }
              if (e.key === "Enter") {
                if (isCmd && filteredCommands[0]) {
                  filteredCommands[0].action();
                } else if (!isCmd && filteredFiles[0]) {
                  openFile(filteredFiles[0].path, filteredFiles[0].name);
                }
                setQuery("");
                setCommandPaletteMode(null);
              }
            }}
          />
        </div>

        <div className="palette-list">
          {isCmd
            ? filteredCommands.map((cmd) => (
                <button
                  key={cmd.id}
                  className="palette-item"
                  onClick={() => {
                    cmd.action();
                    setQuery("");
                    setCommandPaletteMode(null);
                  }}
                >
                  <span>{cmd.label}</span>
                  {cmd.hint && <span className="kbd">{cmd.hint}</span>}
                </button>
              ))
            : filteredFiles.map((file) => (
                <button
                  key={file.path}
                  className="palette-item"
                  onClick={() => {
                    openFile(file.path, file.name);
                    setQuery("");
                    setCommandPaletteMode(null);
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <FileIcon name={file.name} size={13} />
                    <span>{file.name}</span>
                  </span>
                  <span className="palette-item-sub">{file.relativePath}</span>
                </button>
              ))}
        </div>
      </div>
    </div>
  );
}
