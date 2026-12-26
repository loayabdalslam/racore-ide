use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportedSessionSummary {
    pub id: String,
    pub agent: String,
    pub title: String,
    pub preview: String,
    pub path: String,
    pub project_name: String,
    pub project_path: String,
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
    #[serde(default)]
    pub project_name: String,
    #[serde(default)]
    pub project_path: String,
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

#[tauri::command]
pub fn scan_local_sessions() -> Vec<ImportedSessionSummary> {
    let mut all = Vec::new();

    // Racore++ native saved sessions only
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
                            agent: if sess.agent.is_empty() { "racore".to_string() } else { sess.agent },
                            title: sess.title,
                            preview,
                            path: p.to_string_lossy().to_string(),
                            project_name: if sess.project_name.is_empty() { "General".to_string() } else { sess.project_name },
                            project_path: sess.project_path,
                            updated_at: file_mtime_str(&p),
                            message_count: sess.messages.len(),
                            editable: true,
                        });
                    }
                }
            }
        }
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
        project_name: "General".to_string(),
        project_path: String::new(),
        messages,
    })
}

#[tauri::command]
pub fn save_racore_session(
    id: Option<String>,
    title: String,
    agent: Option<String>,
    project_name: Option<String>,
    project_path: Option<String>,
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
        agent: agent.unwrap_or_else(|| "racore".to_string()),
        title,
        path: path.to_string_lossy().to_string(),
        project_name: project_name.unwrap_or_else(|| "General".to_string()),
        project_path: project_path.unwrap_or_default(),
        messages,
    };
    let json = serde_json::to_string_pretty(&session).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())?;
    Ok(session)
}

#[tauri::command]
pub fn rename_racore_session(path: String, new_title: String) -> Result<LoadedSession, String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("Session file not found: {}", path));
    }
    let trimmed = new_title.trim();
    if trimmed.is_empty() {
        return Err("Session title cannot be empty.".to_string());
    }
    let raw = fs::read_to_string(p).map_err(|e| e.to_string())?;
    let mut sess = serde_json::from_str::<LoadedSession>(&raw).map_err(|e| e.to_string())?;
    sess.title = trimmed.to_string();
    let json = serde_json::to_string_pretty(&sess).map_err(|e| e.to_string())?;
    fs::write(p, json).map_err(|e| e.to_string())?;
    Ok(sess)
}

#[tauri::command]
pub fn delete_racore_session(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.starts_with(racore_sessions_dir()) {
        return Err("Only Racore++ native sessions can be deleted directly. Original agent logs are protected.".to_string());
    }
    fs::remove_file(p).map_err(|e| e.to_string())
}
