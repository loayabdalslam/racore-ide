use ignore::WalkBuilder;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConceptCommit {
    pub hash: String,
    pub message: String,
    pub author: String,
    pub date: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConceptNode {
    pub id: String,
    pub label: String,
    pub category: String, // "ui" | "core" | "backend" | "ai" | "config" | "test" | "other"
    pub summary: String,
    pub path: String,
    pub file_count: usize,
    pub line_count: usize,
    pub files: Vec<String>,
    pub symbols: Vec<String>,
    pub test_cases: Vec<String>,
    pub commit_count: usize,
    pub history: Vec<ConceptCommit>,
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConceptEdge {
    pub from: String,
    pub to: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RepoCanvasData {
    pub root: String,
    pub total_files: usize,
    pub total_lines: usize,
    pub nodes: Vec<ConceptNode>,
    pub edges: Vec<ConceptEdge>,
}

fn should_skip(name: &str) -> bool {
    matches!(
        name,
        ".git" | "node_modules" | "target" | "dist" | "build" | ".next" | "__pycache__" | ".venv" | "icons"
    )
}

fn categorize(group: &str) -> &'static str {
    let g = group.to_lowercase();
    if g.contains("test") || g.contains("spec") {
        "test"
    } else if g.contains("ai") || g.contains("agent") || g.contains("llm") || g.contains("mcp") {
        "ai"
    } else if g.contains("component") || g.contains("ui") || g.contains("page") || g.contains("style") {
        "ui"
    } else if g.contains("src-tauri") || g.contains("backend") || g.contains("server") || g.contains("api") {
        "backend"
    } else if g.contains("store") || g.contains("lib") || g.contains("core") || g.contains("util") || g.contains("type") {
        "core"
    } else if g == "root" || g.contains("config") {
        "config"
    } else {
        "other"
    }
}

fn extract_symbols_and_tests(content: &str) -> (Vec<String>, Vec<String>) {
    let mut symbols = Vec::new();
    let mut tests = Vec::new();

    for line in content.lines() {
        let t = line.trim();
        // Rust functions & structs
        if let Some(rest) = t.strip_prefix("pub fn ").or_else(|| t.strip_prefix("pub async fn ")) {
            if let Some(name) = rest.split('(').next() {
                symbols.push(format!("fn {}", name.trim()));
            }
        } else if let Some(rest) = t.strip_prefix("pub struct ") {
            if let Some(name) = rest.split(['{', '<', '(', ' ']).next() {
                symbols.push(format!("struct {}", name.trim()));
            }
        } else if let Some(rest) = t.strip_prefix("export function ").or_else(|| t.strip_prefix("export async function ")) {
            if let Some(name) = rest.split(['(', '<']).next() {
                symbols.push(format!("fn {}", name.trim()));
            }
        } else if let Some(rest) = t.strip_prefix("export const ") {
            if let Some(name) = rest.split(['=', ':', ' ']).next() {
                symbols.push(format!("const {}", name.trim()));
            }
        } else if let Some(rest) = t.strip_prefix("export interface ") {
            if let Some(name) = rest.split(['{', '<', ' ']).next() {
                symbols.push(format!("interface {}", name.trim()));
            }
        } else if let Some(rest) = t.strip_prefix("def ") {
            if let Some(name) = rest.split('(').next() {
                symbols.push(format!("def {}", name.trim()));
            }
        }

        // Test case detection
        if t.contains("#[test]") || t.starts_with("it(") || t.starts_with("test(") || t.starts_with("fn test_") || t.starts_with("def test_") {
            tests.push(t.chars().take(64).collect());
        }
    }

    symbols.truncate(12);
    tests.truncate(8);
    (symbols, tests)
}

fn get_path_git_history(root: &str, rel_path: &str) -> (usize, Vec<ConceptCommit>) {
    let target = if rel_path == "root" { "." } else { rel_path };
    let out = Command::new("git")
        .args([
            "log",
            "-n",
            "6",
            "--pretty=format:%h||%s||%an||%ar",
            "--",
            target,
        ])
        .current_dir(root)
        .output();

    let mut history = Vec::new();
    if let Ok(o) = out {
        if o.status.success() {
            for line in String::from_utf8_lossy(&o.stdout).lines() {
                let parts: Vec<&str> = line.split("||").collect();
                if parts.len() >= 4 {
                    history.push(ConceptCommit {
                        hash: parts[0].to_string(),
                        message: parts[1].to_string(),
                        author: parts[2].to_string(),
                        date: parts[3].to_string(),
                    });
                }
            }
        }
    }

    let count_out = Command::new("git")
        .args(["rev-list", "--count", "HEAD", "--", target])
        .current_dir(root)
        .output();
    let count = count_out
        .ok()
        .and_then(|o| String::from_utf8_lossy(&o.stdout).trim().parse::<usize>().ok())
        .unwrap_or(history.len());

    (count, history)
}

fn describe_concept(group: &str, category: &str, file_count: usize, symbols: &[String]) -> String {
    let g = group.to_lowercase();
    if g.contains("components") {
        return "Interactive UI layer (React Components): renders screens, tabs, Git panel, Canvas, and modals wired to the central store.".to_string();
    }
    if g.contains("store") {
        return "Central state management (Zustand Store): coordinates UI state with the Tauri backend, managing tabs, sessions, themes, and permissions.".to_string();
    }
    if g.contains("lib") {
        return "Utilities & IPC Bridge: provides typed wrappers for Rust/Tauri commands, theme engine, SVG icons, and Monaco configuration.".to_string();
    }
    if g.contains("styles") {
        return "Design System & CSS Tokens: defines colors, typography, spacing, and layout styles across IDE, ROLX, and Canvas modes.".to_string();
    }
    if g.contains("types") {
        return "Shared data contracts (TypeScript Interfaces): ensures strict type alignment between the React frontend and Rust backend.".to_string();
    }
    if g.contains("src-tauri/src") {
        return "Native Backend (Rust + Tauri v2): executes filesystem ops, Git, dual-mode terminal, AI/ACP streaming, live watcher, and updater.".to_string();
    }
    if g == "root" {
        return "Root project configuration (Vite, TypeScript, npm, Git, README): ties the workspace build and documentation together.".to_string();
    }
    let sym_hint = if !symbols.is_empty() {
        format!(" Key exports: {}.", symbols.iter().take(3).cloned().collect::<Vec<_>>().join(", "))
    } else {
        String::new()
    };
    format!(
        "{} module ({}) containing {} file(s).{}",
        group, category, file_count, sym_hint
    )
}

fn describe_edge(from: &str, to: &str) -> String {
    let f = from.to_lowercase();
    let t = to.to_lowercase();
    if f.contains("component") && t.contains("store") {
        "reads/updates state".to_string()
    } else if f.contains("component") && t.contains("lib") {
        "calls helpers & IPC".to_string()
    } else if f.contains("store") && t.contains("lib") {
        "invokes Tauri backend".to_string()
    } else if t.contains("type") {
        "imports types".to_string()
    } else if t.contains("style") {
        "applies theme".to_string()
    } else if f.contains("lib") && t.contains("src-tauri") {
        "IPC commands".to_string()
    } else {
        "uses / imports".to_string()
    }
}

#[tauri::command]
pub fn analyze_repo_canvas(root: String) -> Result<RepoCanvasData, String> {
    let root_path = Path::new(&root);
    if !root_path.exists() {
        return Err("Workspace path does not exist.".to_string());
    }

    struct Bucket {
        files: Vec<String>,
        lines: usize,
        symbols: Vec<String>,
        tests: Vec<String>,
        imports: HashSet<String>,
    }

    let mut buckets: HashMap<String, Bucket> = HashMap::new();
    let mut total_files = 0usize;
    let mut total_lines = 0usize;

    for entry in WalkBuilder::new(root_path)
        .hidden(false)
        .ignore(true)
        .git_ignore(true)
        .filter_entry(|e| !should_skip(&e.file_name().to_string_lossy()))
        .build()
        .flatten()
    {
        if !entry.file_type().map(|t| t.is_file()).unwrap_or(false) {
            continue;
        }
        let full = entry.path();
        let rel = full
            .strip_prefix(root_path)
            .unwrap_or(full)
            .to_string_lossy()
            .replace('\\', "/");

        let parts: Vec<&str> = rel.split('/').collect();
        let group = if parts.len() == 1 {
            "root".to_string()
        } else if parts.len() >= 3 && (parts[0] == "src" || parts[0] == "src-tauri") {
            format!("{}/{}", parts[0], parts[1])
        } else {
            parts[0].to_string()
        };

        let bucket = buckets.entry(group).or_insert_with(|| Bucket {
            files: Vec::new(),
            lines: 0,
            symbols: Vec::new(),
            tests: Vec::new(),
            imports: HashSet::new(),
        });

        total_files += 1;
        bucket.files.push(rel.clone());

        if let Ok(meta) = entry.metadata() {
            if meta.len() < 512 * 1024 {
                if let Ok(content) = fs::read_to_string(full) {
                    let lc = content.lines().count();
                    total_lines += lc;
                    bucket.lines += lc;
                    let (syms, tcs) = extract_symbols_and_tests(&content);
                    for s in syms {
                        if bucket.symbols.len() < 16 && !bucket.symbols.contains(&s) {
                            bucket.symbols.push(s);
                        }
                    }
                    for tc in tcs {
                        if bucket.tests.len() < 10 && !bucket.tests.contains(&tc) {
                            bucket.tests.push(tc);
                        }
                    }
                    // Rough import detection for cross-node edges
                    for line in content.lines() {
                        let lt = line.trim();
                        if lt.starts_with("import ") || lt.starts_with("mod ") || lt.starts_with("use ") {
                            bucket.imports.insert(lt.to_string());
                        }
                    }
                }
            }
        }
    }

    let mut keys: Vec<String> = buckets.keys().cloned().collect();
    keys.sort();

    let cols = 3usize;
    let x_gap = 330.0;
    let y_gap = 210.0;

    let mut nodes = Vec::new();
    for (idx, key) in keys.iter().enumerate() {
        let b = &buckets[key];
        let (commit_count, history) = get_path_git_history(&root, key);
        let col = idx % cols;
        let row = idx / cols;

        let cat = categorize(key).to_string();
        let summary = describe_concept(key, &cat, b.files.len(), &b.symbols);

        nodes.push(ConceptNode {
            id: key.clone(),
            label: key.clone(),
            category: cat,
            summary,
            path: key.clone(),
            file_count: b.files.len(),
            line_count: b.lines,
            files: b.files.iter().take(20).cloned().collect(),
            symbols: b.symbols.clone(),
            test_cases: b.tests.clone(),
            commit_count,
            history,
            x: 60.0 + col as f64 * x_gap,
            y: 60.0 + row as f64 * y_gap,
        });
    }

    // Derive edges between modules using import references
    let mut edges = Vec::new();
    for key in &keys {
        let b = &buckets[key];
        for other in &keys {
            if key == other || other == "root" {
                continue;
            }
            let needle = other.split('/').last().unwrap_or(other);
            if needle.len() < 3 {
                continue;
            }
            if b.imports.iter().any(|imp| imp.contains(needle)) {
                edges.push(ConceptEdge {
                    from: key.clone(),
                    to: other.clone(),
                    label: describe_edge(key, other),
                });
            }
        }
    }
    edges.truncate(35);

    Ok(RepoCanvasData {
        root,
        total_files,
        total_lines,
        nodes,
        edges,
    })
}

fn describe_file(rel: &str, symbols: &[String], lines: usize) -> String {
    let name = rel.split('/').last().unwrap_or(rel).to_lowercase();
    if name.ends_with(".tsx") || name.ends_with(".jsx") {
        return format!(
            "React UI component ({} lines) with {} exported symbol(s).",
            lines,
            symbols.len()
        );
    }
    if name.ends_with(".rs") {
        return format!(
            "Rust backend module ({} lines) with {} public item(s).",
            lines,
            symbols.len()
        );
    }
    if name.ends_with(".css") {
        return format!("CSS stylesheet & design tokens ({} lines).", lines);
    }
    if name.ends_with(".ts") || name.ends_with(".js") {
        return format!(
            "TypeScript/JS logic module ({} lines) with {} exported item(s).",
            lines,
            symbols.len()
        );
    }
    if name.ends_with(".json") || name.ends_with(".toml") {
        return format!("Configuration file ({} lines).", lines);
    }
    if name.ends_with(".md") {
        return format!("Markdown documentation ({} lines).", lines);
    }
    format!("File {} ({} lines).", rel, lines)
}

#[tauri::command]
pub fn analyze_folder_canvas(root: String, folder: String) -> Result<RepoCanvasData, String> {
    let root_path = Path::new(&root);
    let target_dir = if folder == "root" {
        root_path.to_path_buf()
    } else {
        root_path.join(&folder)
    };
    if !target_dir.exists() {
        return Err(format!("Folder does not exist: {}", folder));
    }

    let mut items: Vec<(String, String, usize, Vec<String>, Vec<String>, HashSet<String>)> = Vec::new();
    let mut total_lines = 0usize;

    let max_depth = if folder == "root" { 1 } else { 4 };
    for entry in WalkBuilder::new(&target_dir)
        .max_depth(Some(max_depth))
        .hidden(false)
        .ignore(true)
        .git_ignore(true)
        .filter_entry(|e| !should_skip(&e.file_name().to_string_lossy()))
        .build()
        .flatten()
    {
        if !entry.file_type().map(|t| t.is_file()).unwrap_or(false) {
            continue;
        }
        let full = entry.path();
        let rel = full
            .strip_prefix(root_path)
            .unwrap_or(full)
            .to_string_lossy()
            .replace('\\', "/");
        let name = full
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or(&rel)
            .to_string();

        let mut lines = 0usize;
        let mut symbols = Vec::new();
        let mut tests = Vec::new();
        let mut imports = HashSet::new();

        if let Ok(meta) = entry.metadata() {
            if meta.len() < 512 * 1024 {
                if let Ok(content) = fs::read_to_string(full) {
                    lines = content.lines().count();
                    total_lines += lines;
                    let (s, t) = extract_symbols_and_tests(&content);
                    symbols = s;
                    tests = t;
                    for line in content.lines() {
                        let lt = line.trim();
                        if lt.starts_with("import ") || lt.starts_with("mod ") || lt.starts_with("use ") {
                            imports.insert(lt.to_string());
                        }
                    }
                }
            }
        }

        items.push((rel, name, lines, symbols, tests, imports));
    }

    items.sort_by(|a, b| a.0.cmp(&b.0));
    let total_files = items.len();
    let cols = 3usize;
    let x_gap = 330.0;
    let y_gap = 225.0;

    let mut nodes = Vec::new();
    for (idx, (rel, name, lines, symbols, tests, _)) in items.iter().enumerate() {
        let (commit_count, history) = get_path_git_history(&root, rel);
        let col = idx % cols;
        let row = idx / cols;
        let summary = describe_file(rel, symbols, *lines);

        nodes.push(ConceptNode {
            id: rel.clone(),
            label: name.clone(),
            category: categorize(rel).to_string(),
            summary,
            path: rel.clone(),
            file_count: 1,
            line_count: *lines,
            files: vec![rel.clone()],
            symbols: symbols.clone(),
            test_cases: tests.clone(),
            commit_count,
            history,
            x: 60.0 + col as f64 * x_gap,
            y: 60.0 + row as f64 * y_gap,
        });
    }

    let mut edges = Vec::new();
    for (rel, _, _, _, _, imports) in &items {
        for (other_rel, other_name, _, _, _, _) in &items {
            if rel == other_rel {
                continue;
            }
            let stem = other_name.split('.').next().unwrap_or(other_name);
            if stem.len() < 3 {
                continue;
            }
            if imports.iter().any(|imp| imp.contains(stem)) {
                edges.push(ConceptEdge {
                    from: rel.clone(),
                    to: other_rel.clone(),
                    label: "imports".to_string(),
                });
            }
        }
    }
    edges.truncate(40);

    Ok(RepoCanvasData {
        root,
        total_files,
        total_lines,
        nodes,
        edges,
    })
}
