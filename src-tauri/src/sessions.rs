use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportedSessionSummary {
    pub id: String,
    pub agent: String,
    pub title: String,
    pub preview: String,
    pub path: String,
    pub updated_at: String,
    pub message_count: usize,
    pub editable: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionMessage {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadedSession {
    pub id: String,
    pub agent: String,
    pub title: String,
    pub path: String,
    pub messages: Vec<SessionMessage>,
}

fn home() -> PathBuf {
    dirs::home_dir().unwrap_or_else(|| PathBuf::from("."))
}

fn racore_sessions_dir() -> PathBuf {
    home().join(".racore-ide").join("sessions")
}

fn file_mtime_str(path: &Path) -> String {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .map(|t| {
            let dt: chrono::DateTime<chrono::Utc> = t.into();
            dt.format("%Y-%m-%d %H:%M").to_string()
        })
        .unwrap_or_else(|_| "unknown".to_string())
}

fn extract_jsonl_messages(path: &Path, limit: usize) -> Vec<SessionMessage> {
    let Ok(text) = fs::read_to_string(path) else {
        return Vec::new();
    };
    let mut out = Vec::new();
    for line in text.lines() {
        if out.len() >= limit {
            break;
        }
        let Ok(v) = serde_json::from_str::<serde_json::Value>(line) else {
            continue;
        };
        // Handle multiple common schemas (Claude Code, Codex, Antigravity transcript)
        let role = v
            .get("role")
            .or_else(|| v.get("type"))
            .or_else(|| v.get("author"))
            .and_then(|x| x.as_str())
            .unwrap_or("user")
            .to_lowercase();

        let normalized_role = if role.contains("assistant") || role.contains("model") || role.contains("agent") {
            "assistant"
        } else if role.contains("user") || role.contains("human") {
            "user"
        } else {
            continue;
        };

        let content_opt = v
            .get("content")
            .or_else(|| v.get("text"))
            .or_else(|| v.get("message").and_then(|m| m.get("content")))
            .or_else(|| v.get("payload").and_then(|p| p.get("message")));

        let Some(c) = content_opt else { continue };
        let text_val = if let Some(s) = c.as_str() {
            s.to_string()
        } else if let Some(arr) = c.as_array() {
            arr.iter()
                .filter_map(|item| item.get("text").and_then(|t| t.as_str()))
                .collect::<Vec<_>>()
                .join("\n")
        } else {
            continue;
        };

        let trimmed = text_val.trim();
        if trimmed.is_empty() {
            continue;
        }
        out.push(SessionMessage {
            role: normalized_role.to_string(),
            content: trimmed.chars().take(6000).collect(),
        });
    }
    out
}

fn scan_jsonl_dir(dir: &Path, agent: &str, max_sessions: usize) -> Vec<ImportedSessionSummary> {
    if !dir.exists() {
        return Vec::new();
    }
    let mut results = Vec::new();
    for entry in WalkDir::new(dir).max_depth(5).into_iter().flatten() {
        if results.len() >= max_sessions {
            break;
        }
        let p = entry.path();
        if !p.is_file() {
            continue;
        }
        let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("");
        if ext != "jsonl" {
            continue;
        }
        let msgs = extract_jsonl_messages(p, 80);
        if msgs.is_empty() {
            continue;
        }
        let title = msgs
            .iter()
            .find(|m| m.role == "user")
            .map(|m| m.content.lines().next().unwrap_or("Session").chars().take(64).collect::<String>())
            .unwrap_or_else(|| p.file_stem().and_then(|s| s.to_str()).unwrap_or("Session").to_string());
        let preview = msgs
            .last()
            .map(|m| m.content.chars().take(120).collect::<String>())
            .unwrap_or_default();

        results.push(ImportedSessionSummary {
            id: format!("{}-{}", agent, p.to_string_lossy()),
            agent: agent.to_string(),
            title,
            preview,
            path: p.to_string_lossy().to_string(),
            updated_at: file_mtime_str(p),
            message_count: msgs.len(),
            editable: true,
        });
    }
    results
}

#[tauri::command]
pub fn scan_local_sessions() -> Vec<ImportedSessionSummary> {
    let h = home();
    let mut all = Vec::new();

    // 1. Racore++ saved sessions
    let rdir = racore_sessions_dir();
    if rdir.exists() {
        if let Ok(entries) = fs::read_dir(&rdir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.extension().and_then(|e| e.to_str()) != Some("json") {
                    continue;
                }
                if let Ok(raw) = fs::read_to_string(&p) {
                    if let Ok(sess) = serde_json::from_str::<LoadedSession>(&raw) {
                        let preview = sess
                            .messages
                            .last()
                            .map(|m| m.content.chars().take(120).collect::<String>())
                            .unwrap_or_default();
                        all.push(ImportedSessionSummary {
                            id: sess.id,
                            agent: "racore".to_string(),
                            title: sess.title,
                            preview,
                            path: p.to_string_lossy().to_string(),
                            updated_at: file_mtime_str(&p),
                            message_count: sess.messages.len(),
                            editable: true,
                        });
                    }
                }
            }
        }
    }

    // 2. Claude Code sessions
    all.extend(scan_jsonl_dir(&h.join(".claude").join("projects"), "claude", 25));

    // 3. Codex CLI sessions
    all.extend(scan_jsonl_dir(&h.join(".codex").join("sessions"), "codex", 25));

    // 4. Antigravity / Gemini brain transcripts
    all.extend(scan_jsonl_dir(
        &h.join(".gemini").join("antigravity").join("brain"),
        "antigravity",
        25,
    ));

    // 5. Goose sessions
    let goose_cfg = h.join(".config").join("goose").join("sessions");
    all.extend(scan_jsonl_dir(&goose_cfg, "goose", 15));
    #[cfg(target_os = "windows")]
    if let Some(appdata) = dirs::data_dir() {
        all.extend(scan_jsonl_dir(
            &appdata.join("Block").join("goose").join("sessions"),
            "goose",
            15,
        ));
    }

    all.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
    all
}

#[tauri::command]
pub fn load_local_session(path: String) -> Result<LoadedSession, String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("Session file not found: {}", path));
    }
    let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("");
    if ext == "json" {
        let raw = fs::read_to_string(p).map_err(|e| e.to_string())?;
        return serde_json::from_str::<LoadedSession>(&raw).map_err(|e| e.to_string());
    }

    let messages = extract_jsonl_messages(p, 200);
    let title = messages
        .iter()
        .find(|m| m.role == "user")
        .map(|m| m.content.lines().next().unwrap_or("Imported Session").chars().take(64).collect::<String>())
        .unwrap_or_else(|| "Imported Session".to_string());

    let agent = if path.contains(".claude") {
        "claude"
    } else if path.contains(".codex") {
        "codex"
    } else if path.contains("antigravity") || path.contains(".gemini") {
        "antigravity"
    } else if path.contains("goose") {
        "goose"
    } else {
        "local"
    };

    Ok(LoadedSession {
        id: format!("{}-{}", agent, chrono::Utc::now().timestamp_millis()),
        agent: agent.to_string(),
        title,
        path,
        messages,
    })
}

#[tauri::command]
pub fn save_racore_session(
    id: Option<String>,
    title: String,
    messages: Vec<SessionMessage>,
) -> Result<LoadedSession, String> {
    let dir = racore_sessions_dir();
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let sid = id.unwrap_or_else(|| format!("sess-{}", chrono::Utc::now().timestamp_millis()));
    let safe_id: String = sid
        .chars()
        .map(|c| if c.is_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .take(64)
        .collect();
    let path = dir.join(format!("{}.json", safe_id));
    let session = LoadedSession {
        id: safe_id,
        agent: "racore".to_string(),
        title,
        path: path.to_string_lossy().to_string(),
        messages,
    };
    let json = serde_json::to_string_pretty(&session).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())?;
    Ok(session)
}

#[tauri::command]
pub fn delete_racore_session(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.starts_with(racore_sessions_dir()) {
        return Err("Only Racore++ native sessions can be deleted directly. Original agent logs are protected.".to_string());
    }
    fs::remove_file(p).map_err(|e| e.to_string())
}
