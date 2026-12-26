import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type {
  AiBackendProfile,
  AiConfig,
  DetectedCliAgent,
  FileNode,
  FlatFileEntry,
  GitSummary,
  SearchMatch,
} from "../types/ide";

export const isTauri = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export async function pickWorkspaceFolder(): Promise<string | null> {
  if (!isTauri()) return null;
  const selected = await open({ directory: true, multiple: false });
  return typeof selected === "string" ? selected : null;
}

export async function minimizeWindow() {
  if (isTauri()) await getCurrentWindow().minimize();
}
export async function toggleMaximizeWindow() {
  if (isTauri()) await getCurrentWindow().toggleMaximize();
}
export async function closeWindow() {
  if (isTauri()) await getCurrentWindow().close();
}

export async function getCurrentDir(): Promise<string> {
  if (!isTauri()) return "";
  return invoke<string>("get_current_dir");
}

export async function readWorkspaceTree(
  root: string,
  maxDepth = 5
): Promise<FileNode[]> {
  if (!isTauri()) return [];
  return invoke<FileNode[]>("read_workspace_tree", { root, maxDepth });
}

export async function readFileText(path: string): Promise<string> {
  if (!isTauri()) return "";
  return invoke<string>("read_file_text", { path });
}

export async function readFileBase64(path: string): Promise<string> {
  if (!isTauri()) return "";
  return invoke<string>("read_file_base64", { path });
}

export async function getFileSize(path: string): Promise<number> {
  if (!isTauri()) return 0;
  return invoke<number>("get_file_size", { path });
}

export async function writeFileText(
  path: string,
  content: string
): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("write_file_text", { path, content });
}

export async function createFileEntry(
  path: string,
  isDir: boolean
): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("create_file_entry", { path, isDir });
}

export async function deleteFileEntry(path: string): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("delete_file_entry", { path });
}

export async function listWorkspaceFiles(
  root: string,
  limit = 500
): Promise<FlatFileEntry[]> {
  if (!isTauri()) return [];
  return invoke<FlatFileEntry[]>("list_workspace_files", { root, limit });
}

export async function searchInWorkspace(
  root: string,
  query: string,
  caseSensitive = false
): Promise<SearchMatch[]> {
  if (!isTauri()) return [];
  return invoke<SearchMatch[]>("search_in_workspace", {
    root,
    query,
    caseSensitive,
    limit: 200,
  });
}

export async function getGitSummary(root: string): Promise<GitSummary> {
  if (!isTauri())
    return { isRepo: false, branch: "", changes: [], stagedChanges: [], commits: [] };
  return invoke<GitSummary>("get_git_summary", { root });
}

export async function getGitDiff(
  root: string,
  filePath?: string
): Promise<string> {
  if (!isTauri()) return "";
  return invoke<string>("get_git_diff", { root, filePath: filePath ?? null });
}

export async function gitStageFile(root: string, filePath: string): Promise<void> {
  return invoke("git_stage_file", { root, filePath });
}

export async function gitUnstageFile(root: string, filePath: string): Promise<void> {
  return invoke("git_unstage_file", { root, filePath });
}

export async function gitStageAll(root: string): Promise<void> {
  return invoke("git_stage_all", { root });
}

export async function gitUnstageAll(root: string): Promise<void> {
  return invoke("git_unstage_all", { root });
}

export async function gitDiscardFile(root: string, filePath: string): Promise<void> {
  return invoke("git_discard_file", { root, filePath });
}

export async function gitCommit(root: string, message: string): Promise<string> {
  return invoke("git_commit", { root, message });
}

export async function gitSync(root: string, action: "pull" | "push"): Promise<string> {
  return invoke("git_sync", { root, action });
}

export async function analyzeRepoCanvas(root: string) {
  if (!isTauri()) {
    return { root, totalFiles: 0, totalLines: 0, nodes: [], edges: [] };
  }
  return invoke<import("../types/ide").RepoCanvasData>("analyze_repo_canvas", {
    root,
  });
}

export async function analyzeFolderCanvas(root: string, folder: string) {
  if (!isTauri()) {
    return { root, totalFiles: 0, totalLines: 0, nodes: [], edges: [] };
  }
  return invoke<import("../types/ide").RepoCanvasData>("analyze_folder_canvas", {
    root,
    folder,
  });
}

export async function runTerminalCommand(
  cwd: string,
  command: string,
  shell?: string
): Promise<{ stdout: string; stderr: string; exitCode: number; shell?: string }> {
  if (!isTauri()) {
    return {
      stdout: `[browser preview · ${shell ?? "powershell"}] ${command}\n`,
      stderr: "",
      exitCode: 0,
      shell: shell ?? "powershell",
    };
  }
  return invoke("run_terminal_command", { cwd, command, shell: shell ?? null });
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  activeProfileId: "local-ollama",
  profiles: [
    {
      id: "local-ollama",
      name: "Ollama (Local)",
      kind: "local",
      protocol: "openai",
      baseUrl: "http://localhost:11434/v1",
      apiKey: "",
      model: "qwen2.5-coder:7b",
      command: "",
      args: [],
    },
    {
      id: "openai-api",
      name: "OpenAI API",
      kind: "api",
      protocol: "openai",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "",
      model: "gpt-4.1",
      command: "",
      args: [],
    },
    {
      id: "anthropic-api",
      name: "Anthropic Claude API",
      kind: "api",
      protocol: "anthropic",
      baseUrl: "https://api.anthropic.com/v1",
      apiKey: "",
      model: "claude-sonnet-4-20250514",
      command: "",
      args: [],
    },
    {
      id: "openrouter-api",
      name: "OpenRouter API",
      kind: "api",
      protocol: "openai",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: "",
      model: "anthropic/claude-sonnet-4",
      command: "",
      args: [],
    },
    {
      id: "cli-claude",
      name: "Claude Code (CLI)",
      kind: "cli",
      protocol: "custom",
      baseUrl: "",
      apiKey: "",
      model: "claude",
      command: "claude",
      args: ["-p"],
    },
    {
      id: "cli-codex",
      name: "Codex (CLI)",
      kind: "cli",
      protocol: "custom",
      baseUrl: "",
      apiKey: "",
      model: "codex",
      command: "codex",
      args: ["exec"],
    },
    {
      id: "cli-gemini",
      name: "Gemini (CLI)",
      kind: "cli",
      protocol: "custom",
      baseUrl: "",
      apiKey: "",
      model: "gemini",
      command: "gemini",
      args: ["-p"],
    },
    {
      id: "acp-default",
      name: "ACP Agent (stdio)",
      kind: "acp",
      protocol: "custom",
      baseUrl: "",
      apiKey: "",
      model: "acp",
      command: "npx",
      args: ["-y", "@zed-industries/claude-code-acp"],
    },
  ],
};

export async function loadAiConfig(): Promise<AiConfig> {
  if (!isTauri()) return DEFAULT_AI_CONFIG;
  return invoke<AiConfig>("load_ai_config");
}

export async function saveAiConfig(config: AiConfig): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("save_ai_config", { config });
}

export async function detectCliAgents(): Promise<DetectedCliAgent[]> {
  if (!isTauri()) return [];
  return invoke<DetectedCliAgent[]>("detect_cli_agents");
}

export async function fetchLocalModels(baseUrl: string): Promise<string[]> {
  if (!isTauri()) return [];
  return invoke<string[]>("fetch_local_models", { baseUrl });
}

export async function testAcpConnection(params: {
  command: string;
  args: string[];
  cwd: string;
}) {
  if (!isTauri()) {
    return {
      ok: true,
      latencyMs: 12,
      protocolVersion: "1",
      agentInfo: "Browser Preview ACP",
      capabilities: "{}",
      message: "Launch via `npm run tauri dev` to run real ACP handshake.",
    };
  }
  return invoke<import("../types/ide").AcpTestResult>("test_acp_connection", params);
}

export async function scanLocalSessions() {
  if (!isTauri()) return [];
  return invoke<import("../types/ide").ImportedSessionSummary[]>("scan_local_sessions");
}

export async function loadLocalSession(path: string) {
  return invoke<import("../types/ide").LoadedSession>("load_local_session", { path });
}

export async function saveRacoreSession(params: {
  id?: string;
  title: string;
  agent?: string;
  projectName?: string;
  projectPath?: string;
  messages: { role: string; content: string }[];
}) {
  return invoke<import("../types/ide").LoadedSession>("save_racore_session", {
    id: params.id ?? null,
    title: params.title,
    agent: params.agent ?? "racore",
    projectName: params.projectName ?? "General",
    projectPath: params.projectPath ?? "",
    messages: params.messages,
  });
}

export async function resetAcpSession(sessionKey?: string) {
  if (!isTauri()) return;
  return invoke<void>("reset_acp_session", { sessionKey: sessionKey ?? null });
}

export async function deleteRacoreSession(path: string) {
  return invoke<void>("delete_racore_session", { path });
}

export async function listAvailableSkills(workspaceRoot: string) {
  if (!isTauri()) return [];
  return invoke<import("../types/ide").SkillItem[]>("list_available_skills", {
    workspaceRoot,
  });
}

export async function installSkillToProject(
  skillPath: string,
  workspaceRoot: string
) {
  return invoke<string>("install_skill_to_project", {
    skillPath,
    workspaceRoot,
  });
}

export async function createCustomSkill(params: {
  workspaceRoot: string;
  name: string;
  description: string;
  instructions: string;
}) {
  return invoke<string>("create_custom_skill", params);
}

export async function checkGithubUpdate(repo: string) {
  return invoke<import("../types/ide").UpdateCheckResult>("check_github_update", {
    repo,
  });
}

export async function pollWorkspaceChanges(
  root: string,
  previous: Record<string, number>
) {
  if (!isTauri()) return [previous, []] as [Record<string, number>, import("../types/ide").LiveFileChange[]];
  return invoke<[Record<string, number>, import("../types/ide").LiveFileChange[]]>(
    "poll_workspace_changes",
    { root, previous }
  );
}

export async function loadGorkbotFiles() {
  return invoke<import("../types/ide").GorkbotMemoryFiles>("load_gorkbot_files");
}

export async function saveGorkbotFile(fileName: string, content: string) {
  return invoke<void>("save_gorkbot_file", { fileName, content });
}

export async function appendGorkbotLog(entry: string) {
  return invoke<string>("append_gorkbot_log", { entry });
}

export async function runGorkbotHeartbeat(workspaceRoot: string) {
  return invoke<import("../types/ide").HeartbeatReport>("run_gorkbot_heartbeat", {
    workspaceRoot,
  });
}

export async function sendAiPrompt(params: {
  profile: AiBackendProfile;
  systemPrompt: string;
  messages: { role: string; content: string }[];
  cwd: string;
  requestId?: string;
  sessionKey?: string;
}): Promise<string> {
  if (!isTauri()) {
    return "Racore++ browser preview: launch via `npm run tauri dev` to connect real Rust AI backends (API, Ollama Local, CLI agents, ACP).";
  }
  return invoke<string>("send_ai_prompt", params);
}

export function detectLanguage(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) return "typescript";
  if (lower.endsWith(".js") || lower.endsWith(".jsx") || lower.endsWith(".mjs"))
    return "javascript";
  if (lower.endsWith(".rs")) return "rust";
  if (lower.endsWith(".py")) return "python";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".css")) return "css";
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (lower.endsWith(".md")) return "markdown";
  if (lower.endsWith(".toml")) return "ini";
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) return "yaml";
  if (lower.endsWith(".sql")) return "sql";
  if (lower.endsWith(".sh") || lower.endsWith(".ps1")) return "shell";
  if (lower.endsWith(".go")) return "go";
  if (lower.endsWith(".c") || lower.endsWith(".h")) return "c";
  if (lower.endsWith(".cpp") || lower.endsWith(".hpp") || lower.endsWith(".cc"))
    return "cpp";
  return "plaintext";
}
