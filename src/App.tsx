import { useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { TitleBar } from "./components/TitleBar";
import { ActivityBar } from "./components/ActivityBar";
import { Sidebar } from "./components/Sidebar";
import { EditorArea } from "./components/EditorArea";
import { BottomPanel } from "./components/BottomPanel";
import { AiPane } from "./components/AiPane";
import { StatusBar } from "./components/StatusBar";
import { CommandPalette } from "./components/CommandPalette";
import { InlineEditModal } from "./components/InlineEditModal";
import { SettingsModal } from "./components/SettingsModal";
import { PermissionModal } from "./components/PermissionModal";
import { CodexMode } from "./components/CodexMode";
import { CanvasMode } from "./components/CanvasMode";
import { isTauri, pollWorkspaceChanges } from "./lib/tauri";
import { useIdeStore } from "./store/useIdeStore";
import type { AiStreamEvent } from "./types/ide";

export default function App() {
  const {
    workspaceRoot,
    appMode,
    sidebarOpen,
    bottomPanelOpen,
    aiPaneOpen,
    initWorkspace,
    toggleSidebar,
    toggleAiPane,
    toggleBottomPanel,
    toggleAppMode,
    saveActiveTab,
    setCommandPaletteMode,
    setInlineEditOpen,
    setSettingsOpen,
    handleLiveChanges,
    applyStreamEvent,
  } = useIdeStore();

  const snapshotRef = useRef<Record<string, number>>({});

  useEffect(() => {
    initWorkspace();
  }, [initWorkspace]);

  // Listen to unified real-time AI streaming events (API / Local / CLI / ACP)
  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    listen<AiStreamEvent>("ai-stream-event", (event) => {
      if (!cancelled) {
        applyStreamEvent(event.payload);
      }
    }).then((fn) => {
      if (cancelled) {
        fn();
      } else {
        unlisten = fn;
      }
    });
    return () => {
      cancelled = true;
      if (unlisten) unlisten();
    };
  }, [applyStreamEvent]);

  // Real-time workspace file watcher polling
  useEffect(() => {
    if (!workspaceRoot) return;
    snapshotRef.current = {};
    const timer = setInterval(async () => {
      try {
        const [nextSnap, changes] = await pollWorkspaceChanges(
          workspaceRoot,
          snapshotRef.current
        );
        snapshotRef.current = nextSnap;
        if (changes.length > 0) {
          await handleLiveChanges(changes);
        }
      } catch {
        // ignore transient errors
      }
    }, 1800);
    return () => clearInterval(timer);
  }, [workspaceRoot, handleLiveChanges]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === "p" && e.shiftKey) {
        e.preventDefault();
        setCommandPaletteMode("commands");
      } else if (key === "p") {
        e.preventDefault();
        setCommandPaletteMode("files");
      } else if (key === "s") {
        e.preventDefault();
        saveActiveTab();
      } else if (key === "b") {
        e.preventDefault();
        toggleSidebar();
      } else if (key === "l") {
        e.preventDefault();
        toggleAiPane();
      } else if (key === "k") {
        e.preventDefault();
        setInlineEditOpen(true);
      } else if (key === "`") {
        e.preventDefault();
        toggleBottomPanel("terminal");
      } else if (key === ",") {
        e.preventDefault();
        setSettingsOpen(true);
      } else if (key === "f" && e.shiftKey) {
        e.preventDefault();
        toggleSidebar("search");
      } else if (key === "e" && e.shiftKey) {
        e.preventDefault();
        toggleSidebar("explorer");
      } else if (key === "m" && e.shiftKey) {
        e.preventDefault();
        toggleAppMode();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    saveActiveTab,
    setCommandPaletteMode,
    setInlineEditOpen,
    setSettingsOpen,
    toggleAiPane,
    toggleAppMode,
    toggleBottomPanel,
    toggleSidebar,
  ]);

  return (
    <div className="ide-shell">
      <TitleBar />
      {appMode === "codex" ? (
        <CodexMode />
      ) : appMode === "canvas" ? (
        <CanvasMode />
      ) : (
        <main className="ide-main">
          <ActivityBar />
          {sidebarOpen && <Sidebar />}
          <div className="center-column">
            <EditorArea />
            {bottomPanelOpen && <BottomPanel />}
          </div>
          {aiPaneOpen && <AiPane />}
        </main>
      )}
      <StatusBar />

      <CommandPalette />
      <InlineEditModal />
      <SettingsModal />
      <PermissionModal />
    </div>
  );
}
