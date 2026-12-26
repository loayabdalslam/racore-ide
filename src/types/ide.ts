export interface FileNode {
  name: string;
  path: string;
  isDir: boolean;
  children?: FileNode[];
}

export interface SearchMatch {
  path: string;
  relativePath: string;
  line: number;
  column: number;
  preview: string;
}

export interface FlatFileEntry {
  name: string;
  path: string;
  relativePath: string;
}

export interface GitChange {
  status: string;
  path: string;
  staged?: boolean;
}

export interface GitCommit {
  hash: string;
  shortHash: string;
  message: string;
  author: string;
  date: string;
  graph: string;
}

export interface GitSummary {
  isRepo: boolean;
  branch: string;
  changes: GitChange[];
  stagedChanges: GitChange[];
  commits: GitCommit[];
}

export interface ConceptCommit {
  hash: string;
  message: string;
  author: string;
  date: string;
}

export interface ConceptNode {
  id: string;
  label: string;
  category: string;
  summary: string;
  path: string;
  fileCount: number;
  lineCount: number;
  files: string[];
  symbols: string[];
  testCases: string[];
  commitCount: number;
  history: ConceptCommit[];
  x: number;
  y: number;
}

export interface ConceptEdge {
  from: string;
  to: string;
  label: string;
}

export interface RepoCanvasData {
  root: string;
  totalFiles: number;
  totalLines: number;
  nodes: ConceptNode[];
  edges: ConceptEdge[];
}

export interface TerminalEntry {
  id: string;
  command: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  shell?: string;
  timestamp: string;
}

export type ShellType =
  | "powershell"
  | "pwsh"
  | "cmd"
  | "bash"
  | "wsl"
  | "node"
  | "python"
  | "sh";

export type AiBackendKind = "api" | "local" | "cli" | "acp";

export interface AiBackendProfile {
  id: string;
  name: string;
  kind: AiBackendKind;
  protocol: "openai" | "anthropic" | "ollama" | "custom";
  baseUrl: string;
  apiKey: string;
  model: string;
  command: string;
  args: string[];
}

export interface AiConfig {
  activeProfileId: string;
  profiles: AiBackendProfile[];
}

export interface DetectedCliAgent {
  id: string;
  label: string;
  command: string;
  installed: boolean;
}

export type AiMode = "agent" | "ask" | "plan";

export interface AiStreamEvent {
  requestId: string;
  kind: "status" | "thinking" | "text" | "tool_call" | "tool_result" | "error" | "done";
  content: string;
  toolName?: string;
  elapsedMs: number;
}

export interface ChatToolEvent {
  kind: "status" | "tool_call" | "tool_result";
  content: string;
  toolName?: string;
  elapsedMs: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  thinking?: string;
  toolEvents?: ChatToolEvent[];
  statusText?: string;
  streaming?: boolean;
  backendLabel?: string;
  mode?: AiMode;
  createdAt: string;
  isError?: boolean;
}

export interface OpenTab {
  path: string;
  name: string;
  content: string;
  savedContent: string;
  language: string;
  dirty: boolean;
}

export type SidebarView = "explorer" | "search" | "git" | "agents" | "sessions" | "skills";
export type BottomPanelTab = "terminal" | "problems" | "output";

export interface ImportedSessionSummary {
  id: string;
  agent: string;
  title: string;
  preview: string;
  path: string;
  projectName: string;
  projectPath: string;
  updatedAt: string;
  messageCount: number;
  editable: boolean;
}

export interface LoadedSession {
  id: string;
  agent: string;
  title: string;
  path: string;
  projectName: string;
  projectPath: string;
  messages: { role: string; content: string }[];
}

export interface SkillItem {
  id: string;
  name: string;
  description: string;
  source: string;
  path: string;
  installedInProject: boolean;
  contentPreview: string;
}

export interface AcpTestResult {
  ok: boolean;
  latencyMs: number;
  protocolVersion: string;
  agentInfo: string;
  capabilities: string;
  message: string;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseUrl: string;
  releaseNotes: string;
  publishedAt: string;
}

export interface LiveFileChange {
  path: string;
  relativePath: string;
  kind: string;
  modifiedMs: number;
}

export interface PermissionPolicy {
  askBeforeShell: boolean;
  askBeforeAcpSpawn: boolean;
  askBeforeSkillInstall: boolean;
  trustedWorkspaces: string[];
}

export interface PendingPermissionRequest {
  id: string;
  title: string;
  description: string;
  command?: string;
  resolve: (allowed: boolean, rememberWorkspace: boolean) => void;
}

export interface GorkbotMemoryFiles {
  soul: string;
  memory: string;
  heartbeat: string;
  agentsManual: string;
  dailyLog: string;
  dailyLogName: string;
  storageDir: string;
}

export interface ProactiveNudge {
  id: string;
  severity: "info" | "warn" | "action";
  category: string;
  title: string;
  detail: string;
  suggestedPrompt: string;
  filePath?: string;
}

export interface HeartbeatReport {
  scannedAt: string;
  workspaceRoot: string;
  filesScanned: number;
  todosFound: number;
  dirtyGitFiles: number;
  untestedModules: number;
  nudges: ProactiveNudge[];
}

export interface GorkbotRoutine {
  id: string;
  name: string;
  schedule: string;
  prompt: string;
  enabled: boolean;
  lastRun?: string;
}
