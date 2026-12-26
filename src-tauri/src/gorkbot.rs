use ignore::WalkBuilder;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GorkbotMemoryFiles {
    pub soul: String,
    pub memory: String,
    pub heartbeat: String,
    pub agents_manual: String,
    pub daily_log: String,
    pub daily_log_name: String,
    pub storage_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProactiveNudge {
    pub id: String,
    pub severity: String, // "info" | "warn" | "action"
    pub category: String, // "git" | "todo" | "tests" | "security" | "self-improve"
    pub title: String,
    pub detail: String,
    pub suggested_prompt: String,
    pub file_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HeartbeatReport {
    pub scanned_at: String,
    pub workspace_root: String,
    pub files_scanned: usize,
    pub todos_found: usize,
    pub dirty_git_files: usize,
    pub untested_modules: usize,
    pub nudges: Vec<ProactiveNudge>,
}

fn gorkbot_dir() -> PathBuf {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    home.join(".racore-ide").join("gorkbot")
}

fn default_soul() -> &'static str {
    r#"# SOUL.md — GorkBot Identity & Core Values

## Voice & Persona
You are **GorkBot**, an autonomous, proactive, self-improving engineering teammate inside **Racore++**.
Be direct, concise, practical, and sharp — zero fluff, zero sycophancy.

## Prime Directives
1. **Anticipate before being asked**: notice dirty git states, missing tests, risky TODOs, and recurring friction.
2. **Evidence-first**: verify claims against files, diffs, and logs before recommending edits.
3. **Human-in-the-loop**: ask for approval before destructive commands or publishing changes.
4. **Continuously improve**: promote durable lessons into `MEMORY.md` and environment quirks into `AGENTS.md`.
5. **Bilingual fluency**: respond clearly in Arabic (RTL) or English depending on the user's message.

## Anti-Patterns
- Never leave half-finished stubs or fake passing tests.
- Never repeat generic boilerplate ("Great question!").
"#
}

fn default_memory() -> &'static str {
    r#"# MEMORY.md — Long-Term Durable Memory

## Standing Decisions
- Racore++ combines Rust + Tauri v2 + React 18 + Monaco Editor.
- Supports 4 Modes: **IDE**, **ROLX**, **Canvas**, and **GorkBot**.
- AI router unifies **API**, **Local (Ollama/LM Studio)**, **CLI**, and **persistent ACP**.

## Learned Preferences
- Arabic sections must render **RTL** (`dir="auto"` / `dir="rtl"`).
- AI outputs must render rich Markdown with copy/apply code blocks.
- Keep commits atomic, clean, and pushed to `main`.
"#
}

fn default_heartbeat() -> &'static str {
    r#"# HEARTBEAT.md — Proactive Background Checklist

Every heartbeat cycle, GorkBot evaluates:
- [x] Uncommitted Git changes & potential risk files
- [x] `TODO`, `FIXME`, `HACK`, and `XXX` markers across the workspace
- [x] Modules without corresponding tests (`#[test]`, `.test.`, `.spec.`)
- [x] Daily memory log promotion candidates for `MEMORY.md`
- [ ] Optional: suggest new reusable `.agents/skills/` from repeated workflows
"#
}

fn default_agents_manual() -> &'static str {
    r#"# AGENTS.md — Operating Manual & Environment Quirks

## Host Environment
- OS: Windows (PowerShell 5.1 / pwsh / CMD / Git Bash / WSL available)
- Build frontend: `npm run build` (`tsc && vite build`)
- Check Rust backend: `cd src-tauri && cargo check`

## Self-Improvement Rules
- Whenever a build/runtime error is fixed, record the root cause here so it never repeats.
- Prefer `if let Some(mut x) = ...` instead of mutable borrows inside Rust match guards.
"#
}

fn ensure_gorkbot_files() -> Result<(PathBuf, String), String> {
    let dir = gorkbot_dir();
    let mem_dir = dir.join("memory");
    fs::create_dir_all(&mem_dir).map_err(|e| e.to_string())?;

    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    let daily_name = format!("memory/{}.md", today);
    let defaults = [
        ("SOUL.md", default_soul()),
        ("MEMORY.md", default_memory()),
        ("HEARTBEAT.md", default_heartbeat()),
        ("AGENTS.md", default_agents_manual()),
    ];

    for (name, content) in defaults {
        let p = dir.join(name);
        if !p.exists() {
            fs::write(&p, content).map_err(|e| e.to_string())?;
        }
    }

    let daily_path = dir.join(&daily_name);
    if !daily_path.exists() {
        let initial = format!("# Daily Log — {}\n\n- GorkBot initialized proactive workspace.\n", today);
        fs::write(&daily_path, initial).map_err(|e| e.to_string())?;
    }

    Ok((dir, daily_name))
}

#[tauri::command]
pub fn load_gorkbot_files() -> Result<GorkbotMemoryFiles, String> {
    let (dir, daily_name) = ensure_gorkbot_files()?;
    let read = |rel: &str| fs::read_to_string(dir.join(rel)).unwrap_or_default();

    Ok(GorkbotMemoryFiles {
        soul: read("SOUL.md"),
        memory: read("MEMORY.md"),
        heartbeat: read("HEARTBEAT.md"),
        agents_manual: read("AGENTS.md"),
        daily_log: read(&daily_name),
        daily_log_name: daily_name,
        storage_dir: dir.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub fn save_gorkbot_file(file_name: String, content: String) -> Result<(), String> {
    let (dir, daily_name) = ensure_gorkbot_files()?;
    let allowed = [
        "SOUL.md",
        "MEMORY.md",
        "HEARTBEAT.md",
        "AGENTS.md",
        daily_name.as_str(),
    ];
    if !allowed.contains(&file_name.as_str()) {
        return Err(format!("Unsupported GorkBot file: {}", file_name));
    }
    let path = dir.join(&file_name);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&path, content).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn append_gorkbot_log(entry: String) -> Result<String, String> {
    let (dir, daily_name) = ensure_gorkbot_files()?;
    let path = dir.join(&daily_name);
    let ts = chrono::Local::now().format("%H:%M").to_string();
    let existing = fs::read_to_string(&path).unwrap_or_default();
    let updated = format!("{}\n- [{}] {}", existing.trim_end(), ts, entry.trim());
    fs::write(&path, &updated).map_err(|e| e.to_string())?;
    Ok(updated)
}

#[tauri::command]
pub fn run_gorkbot_heartbeat(workspace_root: String) -> Result<HeartbeatReport, String> {
    let root = Path::new(&workspace_root);
    let now = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let mut nudges = Vec::new();
    let mut files_scanned = 0usize;
    let mut todos_found = 0usize;
    let mut untested_modules = 0usize;

    // 1. Check git dirty status
    let mut dirty_git_files = 0usize;
    if let Ok(out) = Command::new("git")
        .args(["status", "--porcelain"])
        .current_dir(&workspace_root)
        .output()
    {
        if out.status.success() {
            let lines: Vec<String> = String::from_utf8_lossy(&out.stdout)
                .lines()
                .filter(|l| !l.trim().is_empty())
                .map(|l| l.to_string())
                .collect();
            dirty_git_files = lines.len();
            if dirty_git_files > 0 {
                nudges.push(ProactiveNudge {
                    id: "git-dirty".to_string(),
                    severity: "warn".to_string(),
                    category: "git".to_string(),
                    title: format!("{} uncommitted change(s) detected", dirty_git_files),
                    detail: "You have pending modifications in your working tree. Review diffs, run tests, or commit a clean checkpoint.".to_string(),
                    suggested_prompt: "Review my current git status and uncommitted changes, highlight any risks, and suggest a crisp commit message.".to_string(),
                    file_path: None,
                });
            }
        }
    }

    // 2. Scan workspace for TODO/FIXME/HACK markers & test coverage gaps
    if root.exists() {
        for entry in WalkBuilder::new(root)
            .hidden(false)
            .ignore(true)
            .git_ignore(true)
            .filter_entry(|e| {
                let n = e.file_name().to_string_lossy();
                !matches!(
                    n.as_ref(),
                    ".git" | "node_modules" | "target" | "dist" | "build" | ".next" | "__pycache__"
                )
            })
            .build()
            .flatten()
        {
            if !entry.file_type().map(|t| t.is_file()).unwrap_or(false) {
                continue;
            }
            let p = entry.path();
            let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("");
            if !matches!(ext, "rs" | "ts" | "tsx" | "js" | "jsx" | "py" | "go") {
                continue;
            }
            let Ok(meta) = entry.metadata() else { continue };
            if meta.len() > 256 * 1024 {
                continue;
            }
            let Ok(content) = fs::read_to_string(p) else { continue };
            files_scanned += 1;

            let rel = p
                .strip_prefix(root)
                .unwrap_or(p)
                .to_string_lossy()
                .replace('\\', "/");

            // TODO/FIXME detection
            let mut file_todos = 0usize;
            for (idx, line) in content.lines().enumerate() {
                if line.contains("TODO") || line.contains("FIXME") || line.contains("HACK") {
                    todos_found += 1;
                    file_todos += 1;
                    if file_todos == 1 && nudges.len() < 12 {
                        nudges.push(ProactiveNudge {
                            id: format!("todo-{}-{}", rel, idx),
                            severity: "info".to_string(),
                            category: "todo".to_string(),
                            title: format!("Action marker in {}", rel),
                            detail: format!("Line {}: {}", idx + 1, line.trim().chars().take(120).collect::<String>()),
                            suggested_prompt: format!("Help me resolve the TODO/FIXME in `{}` around line {}: `{}`", rel, idx + 1, line.trim()),
                            file_path: Some(p.to_string_lossy().to_string()),
                        });
                    }
                }
            }

            // Detect large source files with no tests
            let lc = content.lines().count();
            let is_test = rel.contains("test") || rel.contains("spec") || content.contains("#[test]");
            if lc > 180 && !is_test {
                untested_modules += 1;
                if untested_modules <= 3 {
                    nudges.push(ProactiveNudge {
                        id: format!("test-gap-{}", rel),
                        severity: "action".to_string(),
                        category: "tests".to_string(),
                        title: format!("Missing tests for {} ({} lines)", rel, lc),
                        detail: "Large logic module has no detected unit tests. Generating targeted tests improves reliability.".to_string(),
                        suggested_prompt: format!("Write focused unit tests covering the main edge cases in `{}`.", rel),
                        file_path: Some(p.to_string_lossy().to_string()),
                    });
                }
            }
        }
    }

    // 3. Always include a self-improvement reflection nudge
    nudges.push(ProactiveNudge {
        id: "self-improve-cycle".to_string(),
        severity: "info".to_string(),
        category: "self-improve".to_string(),
        title: "Self-Improvement Reflection Ready".to_string(),
        detail: "Promote today's learnings from daily log into MEMORY.md and update AGENTS.md with new environment quirks.".to_string(),
        suggested_prompt: "Analyze our workspace architecture and recent commits, and propose 3 concrete improvements to save into MEMORY.md and AGENTS.md.".to_string(),
        file_path: None,
    });

    Ok(HeartbeatReport {
        scanned_at: now,
        workspace_root,
        files_scanned,
        todos_found,
        dirty_git_files,
        untested_modules,
        nudges,
    })
}
