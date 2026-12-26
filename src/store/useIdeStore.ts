import { create } from "zustand";
import type {
  AiBackendProfile,
  AiConfig,
  AiMode,
  AiStreamEvent,
  AiUsageRecord,
  BottomPanelTab,
  ChatMessage,
  DetectedCliAgent,
  FileNode,
  FlatFileEntry,
  GitSummary,
  ImportedSessionSummary,
  LiveFileChange,
  OpenTab,
  PendingPermissionRequest,
  PermissionPolicy,
  ShellType,
  SidebarView,
  SkillItem,
  TerminalEntry,
} from "../types/ide";
import * as api from "../lib/tauri";
import { applyThemeToDocument } from "../lib/themes";
import { applyLanguageToDocument, type AppLanguage } from "../lib/i18n";

interface IdeState {
  workspaceRoot: string;
  fileTree: FileNode[];
  flatFiles: FlatFileEntry[];
  gitSummary: GitSummary;
  sidebarOpen: boolean;
  sidebarView: SidebarView;
  aiPaneOpen: boolean;
  bottomPanelOpen: boolean;
  bottomPanelTab: BottomPanelTab;
  tabs: OpenTab[];
  activeTabPath: string | null;
  cursorPos: { line: number; col: number };
  terminalEntries: TerminalEntry[];
  terminalRunning: boolean;
  terminalShell: ShellType;
  terminalMode: "command" | "agentic";
  aiConfig: AiConfig;
  detectedCliAgents: DetectedCliAgent[];
  providerModels: Record<string, string[]>;
  aiUsage: Record<string, AiUsageRecord>;
  aiMode: AiMode;
  aiMessages: ChatMessage[];
  aiLoading: boolean;
  activeSessionId: string | null;
  activeSessionTitle: string;
  localSessions: ImportedSessionSummary[];
  skills: SkillItem[];
  liveChanges: LiveFileChange[];
  followLiveFiles: boolean;
  themeId: string;
  language: AppLanguage;
  githubRepo: string;
  appMode: "ide" | "codex" | "canvas";
  pinnedProjects: string[];
  permissionPolicy: PermissionPolicy;
  pendingPermission: PendingPermissionRequest | null;
  commandPaletteMode: "files" | "commands" | null;
  inlineEditOpen: boolean;
  settingsOpen: boolean;

  initWorkspace: () => Promise<void>;
  openWorkspaceFolder: (root?: string) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  openFile: (path: string, name?: string) => Promise<void>;
  closeTab: (path: string) => void;
  setActiveTab: (path: string) => void;
  updateTabContent: (path: string, content: string) => void;
  saveActiveTab: () => Promise<void>;
  createEntry: (parentDir: string, name: string, isDir: boolean) => Promise<void>;
  deleteEntry: (path: string) => Promise<void>;
  setCursorPos: (line: number, col: number) => void;
  toggleSidebar: (view?: SidebarView) => void;
  toggleAiPane: () => void;
  toggleBottomPanel: (tab?: BottomPanelTab) => void;
  runCommand: (command: string, shellOverride?: ShellType) => Promise<void>;
  setTerminalShell: (shell: ShellType) => void;
  setTerminalMode: (mode: "command" | "agentic") => void;
  clearTerminal: () => void;
  setAiMode: (mode: AiMode) => void;
  setActiveAiProfile: (profileId: string) => Promise<void>;
  fetchModelsForProfile: (profileId?: string) => Promise<string[]>;
  resetAiUsage: () => void;
  updateAiProfile: (profile: AiBackendProfile) => Promise<void>;
  addAiProfile: (profile: AiBackendProfile) => Promise<void>;
  removeAiProfile: (profileId: string) => Promise<void>;
  refreshCliAgents: () => Promise<void>;
  sendChatMessage: (text: string, includeActiveFile: boolean) => Promise<void>;
  applyStreamEvent: (ev: AiStreamEvent) => void;
  updateChatMessageContent: (id: string, content: string) => void;
  clearChat: () => void;
  applyCodeToActiveTab: (code: string) => void;
  scanSessions: () => Promise<void>;
  openImportedSession: (path: string) => Promise<void>;
  saveCurrentSession: (title?: string) => Promise<void>;
  renameSession: (path: string, newTitle: string) => Promise<void>;
  deleteSession: (path: string) => Promise<void>;
  refreshSkills: () => Promise<void>;
  installSkill: (skill: SkillItem) => Promise<void>;
  setFollowLiveFiles: (follow: boolean) => void;
  handleLiveChanges: (changes: LiveFileChange[]) => Promise<void>;
  setTheme: (themeId: string) => void;
  setLanguage: (lang: AppLanguage) => void;
  setGithubRepo: (repo: string) => void;
  setAppMode: (mode: "ide" | "codex" | "canvas") => void;
  toggleAppMode: () => void;
  togglePinProject: (projectName: string) => void;
  updatePermissionPolicy: (patch: Partial<PermissionPolicy>) => void;
  requestPermission: (title: string, description: string, command?: string) => Promise<boolean>;
  answerPermission: (allowed: boolean, rememberWorkspace: boolean) => void;
  setCommandPaletteMode: (mode: "files" | "commands" | null) => void;
  setInlineEditOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

const loadStored = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const defaultPolicy: PermissionPolicy = {
  askBeforeShell: true,
  askBeforeAcpSpawn: true,
  askBeforeSkillInstall: true,
  trustedWorkspaces: [],
};

export const useIdeStore = create<IdeState>((set, get) => ({
  workspaceRoot: "",
  fileTree: [],
  flatFiles: [],
  gitSummary: { isRepo: false, branch: "", changes: [], stagedChanges: [], commits: [] },
  sidebarOpen: true,
  sidebarView: "explorer",
  aiPaneOpen: true,
  bottomPanelOpen: true,
  bottomPanelTab: "terminal",
  tabs: [],
  activeTabPath: null,
  cursorPos: { line: 1, col: 1 },
  terminalEntries: [],
  terminalRunning: false,
  terminalShell: loadStored<ShellType>("racore_terminal_shell", "powershell"),
  terminalMode: loadStored<"command" | "agentic">("racore_terminal_mode", "command"),
  aiConfig: api.DEFAULT_AI_CONFIG,
  detectedCliAgents: [],
  providerModels: {},
  aiUsage: loadStored<Record<string, AiUsageRecord>>("racore_ai_usage", {}),
  aiMode: "agent",
  aiMessages: [],
  aiLoading: false,
  activeSessionId: null,
  activeSessionTitle: "Untitled Session",
  localSessions: [],
  skills: [],
  liveChanges: [],
  followLiveFiles: true,
  themeId: loadStored("racore_theme", "cursor-dark-modern"),
  language: loadStored<AppLanguage>("racore_language", "en"),
  githubRepo: loadStored("racore_github_repo", "loayabdalslam/racore-ide"),
  appMode: loadStored<"ide" | "codex" | "canvas">("racore_app_mode", "ide"),
  pinnedProjects: loadStored<string[]>("racore_pinned_projects", []),
  permissionPolicy: loadStored("racore_permissions", defaultPolicy),
  pendingPermission: null,
  commandPaletteMode: null,
  inlineEditOpen: false,
  settingsOpen: false,

  initWorkspace: async () => {
    applyThemeToDocument(get().themeId);
    applyLanguageToDocument(get().language);
    const [cfg, cli, cwd, sessions] = await Promise.all([
      api.loadAiConfig().catch(() => api.DEFAULT_AI_CONFIG),
      api.detectCliAgents().catch(() => []),
      api.getCurrentDir().catch(() => ""),
      api.scanLocalSessions().catch(() => []),
    ]);
    set({ aiConfig: cfg, detectedCliAgents: cli, localSessions: sessions });
    if (cwd) {
      await get().openWorkspaceFolder(cwd);
    }
  },

  openWorkspaceFolder: async (explicitRoot?: string) => {
    const root = explicitRoot ?? (await api.pickWorkspaceFolder());
    if (!root) return;
    set({ workspaceRoot: root, tabs: [], activeTabPath: null, liveChanges: [] });
    await Promise.all([get().refreshWorkspace(), get().refreshSkills()]);
  },

  refreshWorkspace: async () => {
    const root = get().workspaceRoot;
    if (!root) return;
    const [tree, flat, git] = await Promise.all([
      api.readWorkspaceTree(root, 5).catch(() => []),
      api.listWorkspaceFiles(root, 500).catch(() => []),
      api.getGitSummary(root).catch(() => ({
        isRepo: false,
        branch: "",
        changes: [],
        stagedChanges: [],
        commits: [],
      })),
    ]);
    set({ fileTree: tree, flatFiles: flat, gitSummary: git });
  },

  openFile: async (path: string, name?: string) => {
    const existing = get().tabs.find((t) => t.path === path);
    if (existing) {
      set({ activeTabPath: path });
      return;
    }
    const fileName = name ?? path.split(/[/\\]/).pop() ?? path;
    const isBinaryLike = /\.(png|jpe?g|gif|webp|bmp|ico|avif|mp4|webm|mov|m4v|ogv|mp3|wav|ogg|m4a|flac|aac|pdf|zip|tar|gz|7z|rar|exe|dll|so|dylib|wasm|bin|sqlite|db|ttf|otf|woff2?)$/i.test(
      fileName
    );
    const content = isBinaryLike
      ? ""
      : await api.readFileText(path).catch((e) => `// Error: ${e}`);
    const tab: OpenTab = {
      path,
      name: fileName,
      content,
      savedContent: content,
      language: api.detectLanguage(fileName),
      dirty: false,
    };
    set((s) => ({
      tabs: [...s.tabs, tab],
      activeTabPath: path,
    }));
  },

  closeTab: (path: string) => {
    set((s) => {
      const idx = s.tabs.findIndex((t) => t.path === path);
      if (idx === -1) return s;
      const nextTabs = s.tabs.filter((t) => t.path !== path);
      let nextActive = s.activeTabPath;
      if (s.activeTabPath === path) {
        nextActive = nextTabs[idx]?.path ?? nextTabs[idx - 1]?.path ?? null;
      }
      return { tabs: nextTabs, activeTabPath: nextActive };
    });
  },

  setActiveTab: (path: string) => set({ activeTabPath: path }),

  updateTabContent: (path: string, content: string) => {
    set((s) => ({
      tabs: s.tabs.map((t) =>
        t.path === path
          ? { ...t, content, dirty: content !== t.savedContent }
          : t
      ),
    }));
  },

  saveActiveTab: async () => {
    const { activeTabPath, tabs } = get();
    if (!activeTabPath) return;
    const tab = tabs.find((t) => t.path === activeTabPath);
    if (!tab) return;
    await api.writeFileText(tab.path, tab.content);
    set((s) => ({
      tabs: s.tabs.map((t) =>
        t.path === activeTabPath
          ? { ...t, savedContent: t.content, dirty: false }
          : t
      ),
    }));
    get().refreshWorkspace();
  },

  createEntry: async (parentDir: string, name: string, isDir: boolean) => {
    const sep = parentDir.includes("\\") ? "\\" : "/";
    const full = `${parentDir}${sep}${name}`;
    await api.createFileEntry(full, isDir);
    await get().refreshWorkspace();
    if (!isDir) {
      await get().openFile(full, name);
    }
  },

  deleteEntry: async (path: string) => {
    await api.deleteFileEntry(path);
    get().closeTab(path);
    await get().refreshWorkspace();
  },

  setCursorPos: (line: number, col: number) => set({ cursorPos: { line, col } }),

  toggleSidebar: (view?: SidebarView) => {
    set((s) => {
      if (view) {
        if (s.sidebarOpen && s.sidebarView === view) {
          return { sidebarOpen: false };
        }
        return { sidebarOpen: true, sidebarView: view };
      }
      return { sidebarOpen: !s.sidebarOpen };
    });
  },

  toggleAiPane: () => set((s) => ({ aiPaneOpen: !s.aiPaneOpen })),

  toggleBottomPanel: (tab?: BottomPanelTab) => {
    set((s) => {
      if (tab) {
        if (s.bottomPanelOpen && s.bottomPanelTab === tab) {
          return { bottomPanelOpen: false };
        }
        return { bottomPanelOpen: true, bottomPanelTab: tab };
      }
      return { bottomPanelOpen: !s.bottomPanelOpen };
    });
  },

  runCommand: async (command: string, shellOverride?: ShellType) => {
    const cmd = command.trim();
    if (!cmd) return;
    const shell = shellOverride ?? get().terminalShell;

    if (get().permissionPolicy.askBeforeShell) {
      const allowed = await get().requestPermission(
        `Run ${shell.toUpperCase()} Command`,
        `Allow executing this command inside your workspace?`,
        cmd
      );
      if (!allowed) return;
    }

    const cwd = get().workspaceRoot || ".";
    set({ terminalRunning: true, bottomPanelOpen: true, bottomPanelTab: "terminal" });
    try {
      const res = await api.runTerminalCommand(cwd, cmd, shell);
      set((s) => ({
        terminalRunning: false,
        terminalEntries: [
          ...s.terminalEntries,
          {
            id: uid(),
            command: cmd,
            stdout: res.stdout,
            stderr: res.stderr,
            exitCode: res.exitCode,
            shell,
            timestamp: new Date().toLocaleTimeString(),
          },
        ],
      }));
      get().refreshWorkspace();
    } catch (e) {
      set((s) => ({
        terminalRunning: false,
        terminalEntries: [
          ...s.terminalEntries,
          {
            id: uid(),
            command: cmd,
            stdout: "",
            stderr: String(e),
            exitCode: 1,
            shell,
            timestamp: new Date().toLocaleTimeString(),
          },
        ],
      }));
    }
  },

  setTerminalShell: (shell: ShellType) => {
    localStorage.setItem("racore_terminal_shell", JSON.stringify(shell));
    set({ terminalShell: shell });
  },

  setTerminalMode: (mode: "command" | "agentic") => {
    localStorage.setItem("racore_terminal_mode", JSON.stringify(mode));
    set({ terminalMode: mode });
  },

  clearTerminal: () => set({ terminalEntries: [] }),

  setAiMode: (mode: AiMode) => set({ aiMode: mode }),

  setActiveAiProfile: async (profileId: string) => {
    const next = { ...get().aiConfig, activeProfileId: profileId };
    set({ aiConfig: next });
    await api.saveAiConfig(next);
    if (!get().providerModels[profileId]) {
      get().fetchModelsForProfile(profileId).catch(() => {});
    }
  },

  fetchModelsForProfile: async (profileId?: string) => {
    const pid = profileId ?? get().aiConfig.activeProfileId;
    const profile = get().aiConfig.profiles.find((p) => p.id === pid);
    if (!profile) return [];
    const models = await api.fetchProviderModels(profile).catch(() => []);
    if (models.length > 0) {
      set((s) => ({
        providerModels: { ...s.providerModels, [pid]: models },
      }));
    }
    return models;
  },

  resetAiUsage: () => {
    localStorage.setItem("racore_ai_usage", JSON.stringify({}));
    set({ aiUsage: {} });
  },

  updateAiProfile: async (profile: AiBackendProfile) => {
    const cur = get().aiConfig;
    const next: AiConfig = {
      ...cur,
      profiles: cur.profiles.map((p) => (p.id === profile.id ? profile : p)),
    };
    set({ aiConfig: next });
    await api.saveAiConfig(next);
  },

  addAiProfile: async (profile: AiBackendProfile) => {
    const cur = get().aiConfig;
    const next: AiConfig = {
      activeProfileId: profile.id,
      profiles: [...cur.profiles, profile],
    };
    set({ aiConfig: next });
    await api.saveAiConfig(next);
  },

  removeAiProfile: async (profileId: string) => {
    const cur = get().aiConfig;
    const remaining = cur.profiles.filter((p) => p.id !== profileId);
    if (remaining.length === 0) return;
    const next: AiConfig = {
      activeProfileId:
        cur.activeProfileId === profileId
          ? remaining[0].id
          : cur.activeProfileId,
      profiles: remaining,
    };
    set({ aiConfig: next });
    await api.saveAiConfig(next);
  },

  refreshCliAgents: async () => {
    const cli = await api.detectCliAgents().catch(() => []);
    set({ detectedCliAgents: cli });
  },

  sendChatMessage: async (text: string, includeActiveFile: boolean) => {
    const trimmed = text.trim();
    if (!trimmed || get().aiLoading) return;

    const { aiConfig, aiMode, aiMessages, tabs, activeTabPath, workspaceRoot } =
      get();
    const profile =
      aiConfig.profiles.find((p) => p.id === aiConfig.activeProfileId) ??
      aiConfig.profiles[0];

    if (profile.kind === "acp" && get().permissionPolicy.askBeforeAcpSpawn) {
      const ok = await get().requestPermission(
        "Spawn ACP Agent Script",
        `Allow Racore++ to run '${profile.command} ${profile.args.join(" ")}' with access to this workspace?`,
        `${profile.command} ${profile.args.join(" ")}`
      );
      if (!ok) return;
    }

    const userMsg: ChatMessage = {
      id: uid(),
      role: "user",
      content: trimmed,
      mode: aiMode,
      createdAt: new Date().toLocaleTimeString(),
    };

    const requestId = `req-${Date.now()}-${uid()}`;
    const modelLabel =
      profile.model && profile.model !== "acp"
        ? `${profile.name} · ${profile.model}`
        : profile.name;

    const assistantMsg: ChatMessage = {
      id: requestId,
      role: "assistant",
      content: "",
      thinking: "",
      toolEvents: [],
      statusText: `Connecting to ${modelLabel}...`,
      streaming: true,
      backendLabel: `${modelLabel} (${profile.kind.toUpperCase()})`,
      mode: aiMode,
      createdAt: new Date().toLocaleTimeString(),
    };

    const nextTitle =
      aiMessages.length === 0
        ? trimmed.slice(0, 48)
        : get().activeSessionTitle;

    set({
      aiMessages: [...aiMessages, userMsg, assistantMsg],
      aiLoading: true,
      activeSessionTitle: nextTitle,
    });

    const activeTab = tabs.find((t) => t.path === activeTabPath);
    let contextBlock = "";
    if (includeActiveFile && activeTab) {
      contextBlock = `\n\nActive file (${activeTab.name}):\n\`\`\`${activeTab.language}\n${activeTab.content.slice(0, 12000)}\n\`\`\``;
    }

    const level = profile.thinkingLevel ?? "medium";
    const thinkingHint =
      level === "off"
        ? ""
        : level === "low"
          ? " Keep reasoning brief and fast."
          : level === "medium"
            ? " Think carefully before answering."
            : level === "high"
              ? " Perform deep step-by-step reasoning before answering."
              : " Perform exhaustive, maximum-depth reasoning and verify edge cases before answering.";

    const modeHint =
      (aiMode === "agent"
        ? "You are an autonomous coding agent inside Racore++, a Cursor-like IDE. Provide concise, complete, ready-to-apply code blocks."
        : aiMode === "plan"
          ? "You are a software architect. Produce a clear, concise step-by-step implementation plan."
          : "You are a senior coding assistant answering questions concisely with accurate code snippets.") +
      thinkingHint;

    const payloadMessages = [...aiMessages, userMsg].map((m, idx, arr) => ({
      role: m.role,
      content:
        idx === arr.length - 1 ? `${m.content}${contextBlock}` : m.content,
    }));

    const sessionKey =
      get().activeSessionId ?? `sess-${Date.now()}-${uid()}`;
    if (!get().activeSessionId) {
      set({ activeSessionId: sessionKey });
    }

    try {
      const reply = await api.sendAiPrompt({
        profile,
        systemPrompt: modeHint,
        messages: payloadMessages,
        cwd: workspaceRoot || ".",
        requestId,
        sessionKey,
      });
      const finalReply =
        get().aiMessages.find((m) => m.id === requestId)?.content || reply;
      // Track approximate token usage per AI provider
      const estIn = Math.max(
        1,
        Math.round(payloadMessages.reduce((s, m) => s + m.content.length, 0) / 4)
      );
      const estOut = Math.max(1, Math.round(finalReply.length / 4));
      const curUsage = get().aiUsage;
      const prev = curUsage[profile.id];
      const nextUsage: Record<string, AiUsageRecord> = {
        ...curUsage,
        [profile.id]: {
          profileId: profile.id,
          name: profile.name,
          model: profile.model || profile.kind,
          requests: (prev?.requests ?? 0) + 1,
          inputTokens: (prev?.inputTokens ?? 0) + estIn,
          outputTokens: (prev?.outputTokens ?? 0) + estOut,
          totalTokens: (prev?.totalTokens ?? 0) + estIn + estOut,
          lastUsed: new Date().toLocaleTimeString(),
        },
      };
      localStorage.setItem("racore_ai_usage", JSON.stringify(nextUsage));

      set((s) => ({
        aiLoading: false,
        aiUsage: nextUsage,
        aiMessages: s.aiMessages.map((m) =>
          m.id === requestId
            ? {
                ...m,
                content: m.content || reply,
                streaming: false,
                statusText: undefined,
              }
            : m
        ),
      }));
      await get().saveCurrentSession(nextTitle);
    } catch (err) {
      set((s) => ({
        aiLoading: false,
        aiMessages: s.aiMessages.map((m) =>
          m.id === requestId
            ? {
                ...m,
                content: m.content ? `${m.content}\n\nError: ${err}` : String(err),
                streaming: false,
                statusText: undefined,
                isError: true,
              }
            : m
        ),
      }));
    }
  },

  applyStreamEvent: (ev: AiStreamEvent) => {
    set((s) => ({
      aiMessages: s.aiMessages.map((m) => {
        if (m.id !== ev.requestId) return m;
        if (ev.kind === "text") {
          return { ...m, content: (m.content || "") + ev.content };
        }
        if (ev.kind === "thinking") {
          return { ...m, thinking: (m.thinking || "") + ev.content };
        }
        if (ev.kind === "status") {
          return { ...m, statusText: `${ev.content} (${ev.elapsedMs}ms)` };
        }
        if (ev.kind === "tool_call" || ev.kind === "tool_result") {
          const prev = m.toolEvents ?? [];
          return {
            ...m,
            toolEvents: [
              ...prev,
              {
                kind: ev.kind,
                content: ev.content,
                toolName: ev.toolName,
                elapsedMs: ev.elapsedMs,
              },
            ].slice(-60),
          };
        }
        if (ev.kind === "done") {
          return { ...m, streaming: false, statusText: undefined };
        }
        if (ev.kind === "error") {
          return { ...m, streaming: false, statusText: undefined, isError: true };
        }
        return m;
      }),
    }));
  },

  updateChatMessageContent: (id: string, content: string) => {
    set((s) => ({
      aiMessages: s.aiMessages.map((m) =>
        m.id === id ? { ...m, content } : m
      ),
    }));
  },

  clearChat: () => {
    const oldKey = get().activeSessionId;
    if (oldKey) {
      api.resetAcpSession(oldKey).catch(() => {});
    }
    set({
      aiMessages: [],
      activeSessionId: null,
      activeSessionTitle: "Untitled Session",
    });
  },

  applyCodeToActiveTab: (code: string) => {
    const { activeTabPath } = get();
    if (!activeTabPath) return;
    get().updateTabContent(activeTabPath, code);
  },

  scanSessions: async () => {
    const list = await api.scanLocalSessions().catch(() => []);
    set({ localSessions: list });
  },

  openImportedSession: async (path: string) => {
    try {
      const loaded = await api.loadLocalSession(path);
      const msgs: ChatMessage[] = loaded.messages.map((m) => ({
        id: uid(),
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
        backendLabel: `Imported · ${loaded.agent.toUpperCase()}`,
        createdAt: "imported",
      }));
      set({
        aiMessages: msgs,
        activeSessionId: loaded.agent === "racore" ? loaded.id : null,
        activeSessionTitle: loaded.title,
        aiPaneOpen: true,
      });
    } catch (e) {
      console.error("Failed to open session:", e);
    }
  },

  saveCurrentSession: async (title?: string) => {
    const msgs = get().aiMessages;
    if (msgs.length === 0) return;
    const root = get().workspaceRoot;
    const projectName = root
      ? root.split(/[/\\]/).filter(Boolean).pop() || "General"
      : "General";
    const profile =
      get().aiConfig.profiles.find((p) => p.id === get().aiConfig.activeProfileId) ??
      get().aiConfig.profiles[0];
    const hint = `${profile?.name ?? ""} ${profile?.model ?? ""} ${profile?.command ?? ""} ${profile?.baseUrl ?? ""}`.toLowerCase();
    const agentTag = hint.includes("codex")
      ? "codex"
      : hint.includes("claude")
        ? "claude"
        : hint.includes("anthropic")
          ? "anthropic"
          : hint.includes("gemini") || hint.includes("antigravity") || hint.includes("agy")
            ? "gemini"
            : hint.includes("openrouter")
              ? "openrouter"
              : hint.includes("deepseek")
                ? "deepseek"
                : hint.includes("mistral")
                  ? "mistral"
                  : hint.includes("groq")
                    ? "groq"
                    : hint.includes("goose")
                      ? "goose"
                      : hint.includes("xai") || hint.includes("grok")
                        ? "xai"
                        : hint.includes("ollama") || hint.includes("qwen")
                          ? "ollama"
                          : hint.includes("openai") || hint.includes("gpt")
                            ? "openai"
                            : profile?.kind ?? "racore";
    const saved = await api
      .saveRacoreSession({
        id: get().activeSessionId ?? undefined,
        title: title ?? get().activeSessionTitle,
        agent: agentTag,
        projectName,
        projectPath: root,
        messages: msgs.map((m) => ({ role: m.role, content: m.content })),
      })
      .catch(() => null);
    if (saved) {
      set({ activeSessionId: saved.id, activeSessionTitle: saved.title });
      get().scanSessions();
    }
  },

  renameSession: async (path: string, newTitle: string) => {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    const updated = await api.renameRacoreSession(path, trimmed).catch(() => null);
    if (updated) {
      if (get().activeSessionId === updated.id) {
        set({ activeSessionTitle: updated.title });
      }
      await get().scanSessions();
    }
  },

  deleteSession: async (path: string) => {
    await api.deleteRacoreSession(path);
    await get().scanSessions();
  },

  refreshSkills: async () => {
    const root = get().workspaceRoot;
    const list = await api.listAvailableSkills(root || ".").catch(() => []);
    set({ skills: list });
  },

  installSkill: async (skill: SkillItem) => {
    const root = get().workspaceRoot;
    if (!root) return;
    if (get().permissionPolicy.askBeforeSkillInstall) {
      const ok = await get().requestPermission(
        "Install Skill to Project",
        `Copy '${skill.name}' into .agents/skills inside ${root}?`
      );
      if (!ok) return;
    }
    await api.installSkillToProject(skill.path, root);
    await Promise.all([get().refreshSkills(), get().refreshWorkspace()]);
  },

  setFollowLiveFiles: (follow: boolean) => set({ followLiveFiles: follow }),

  handleLiveChanges: async (changes: LiveFileChange[]) => {
    if (changes.length === 0) return;
    set((s) => ({
      liveChanges: [...changes, ...s.liveChanges].slice(0, 30),
    }));
    await get().refreshWorkspace();

    const { tabs, followLiveFiles, openFile } = get();
    // Auto-reload clean open buffers if modified on disk
    for (const ch of changes) {
      const openTab = tabs.find((t) => t.path === ch.path);
      if (openTab && !openTab.dirty) {
        const fresh = await api.readFileText(ch.path).catch(() => null);
        if (fresh !== null && fresh !== openTab.content) {
          set((s) => ({
            tabs: s.tabs.map((t) =>
              t.path === ch.path
                ? { ...t, content: fresh, savedContent: fresh, dirty: false }
                : t
            ),
          }));
        }
      }
    }

    // If follow mode is enabled, jump straight to the latest file being written
    if (followLiveFiles && changes[0]) {
      const latest = changes[0];
      await openFile(latest.path);
    }
  },

  setTheme: (themeId: string) => {
    applyThemeToDocument(themeId);
    localStorage.setItem("racore_theme", JSON.stringify(themeId));
    set({ themeId });
  },

  setLanguage: (lang: AppLanguage) => {
    applyLanguageToDocument(lang);
    localStorage.setItem("racore_language", JSON.stringify(lang));
    set({ language: lang });
  },

  setGithubRepo: (repo: string) => {
    localStorage.setItem("racore_github_repo", JSON.stringify(repo));
    set({ githubRepo: repo });
  },

  setAppMode: (mode: "ide" | "codex" | "canvas") => {
    localStorage.setItem("racore_app_mode", JSON.stringify(mode));
    set({ appMode: mode });
  },

  toggleAppMode: () => {
    const order: ("ide" | "codex" | "canvas")[] = [
      "ide",
      "codex",
      "canvas",
    ];
    const idx = order.indexOf(get().appMode);
    get().setAppMode(order[(idx + 1) % order.length]);
  },

  togglePinProject: (projectName: string) => {
    const cur = get().pinnedProjects;
    const next = cur.includes(projectName)
      ? cur.filter((p) => p !== projectName)
      : [...cur, projectName];
    localStorage.setItem("racore_pinned_projects", JSON.stringify(next));
    set({ pinnedProjects: next });
  },

  updatePermissionPolicy: (patch: Partial<PermissionPolicy>) => {
    const next = { ...get().permissionPolicy, ...patch };
    localStorage.setItem("racore_permissions", JSON.stringify(next));
    set({ permissionPolicy: next });
  },

  requestPermission: (title: string, description: string, command?: string) => {
    const { workspaceRoot, permissionPolicy } = get();
    if (
      workspaceRoot &&
      permissionPolicy.trustedWorkspaces.includes(workspaceRoot)
    ) {
      return Promise.resolve(true);
    }
    return new Promise<boolean>((resolve) => {
      set({
        pendingPermission: {
          id: uid(),
          title,
          description,
          command,
          resolve: (allowed, remember) => {
            if (allowed && remember && workspaceRoot) {
              const cur = get().permissionPolicy;
              get().updatePermissionPolicy({
                trustedWorkspaces: Array.from(
                  new Set([...cur.trustedWorkspaces, workspaceRoot])
                ),
              });
            }
            set({ pendingPermission: null });
            resolve(allowed);
          },
        },
      });
    });
  },

  answerPermission: (allowed: boolean, rememberWorkspace: boolean) => {
    const req = get().pendingPermission;
    if (req) req.resolve(allowed, rememberWorkspace);
  },

  setCommandPaletteMode: (mode) => set({ commandPaletteMode: mode }),
  setInlineEditOpen: (open) => set({ inlineEditOpen: open }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
}));
