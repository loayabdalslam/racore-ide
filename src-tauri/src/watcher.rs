use ignore::WalkBuilder;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::Path;
use std::time::SystemTime;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LiveFileChange {
    pub path: String,
    pub relative_path: String,
    pub kind: String, // "created" | "modified"
    pub modified_ms: u128,
}

fn should_skip(name: &str) -> bool {
    matches!(
        name,
        ".git" | "node_modules" | "target" | "dist" | "build" | ".next" | "__pycache__" | ".venv"
    )
}

#[tauri::command]
pub fn poll_workspace_changes(
    root: String,
    previous: HashMap<String, u128>,
) -> Result<(HashMap<String, u128>, Vec<LiveFileChange>), String> {
    let root_path = Path::new(&root);
    if !root_path.exists() {
        return Err("Workspace path does not exist".to_string());
    }

    let mut current: HashMap<String, u128> = HashMap::new();
    let mut changes: Vec<LiveFileChange> = Vec::new();
    let is_first = previous.is_empty();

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
        let Ok(meta) = entry.metadata() else { continue };
        let ms = meta
            .modified()
            .unwrap_or(SystemTime::UNIX_EPOCH)
            .duration_since(SystemTime::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let full = entry.path().to_string_lossy().to_string();
        current.insert(full.clone(), ms);

        if !is_first {
            let rel = entry
                .path()
                .strip_prefix(root_path)
                .unwrap_or(entry.path())
                .to_string_lossy()
                .replace('\\', "/");
            match previous.get(&full) {
                None => changes.push(LiveFileChange {
                    path: full,
                    relative_path: rel,
                    kind: "created".to_string(),
                    modified_ms: ms,
                }),
                Some(&prev_ms) if ms > prev_ms => changes.push(LiveFileChange {
                    path: full,
                    relative_path: rel,
                    kind: "modified".to_string(),
                    modified_ms: ms,
                }),
                _ => {}
            }
        }
    }

    Ok((current, changes))
}
