use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitChange {
    pub status: String,
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitSummary {
    pub is_repo: bool,
    pub branch: String,
    pub changes: Vec<GitChange>,
}

#[tauri::command]
pub fn get_git_summary(root: String) -> GitSummary {
    let branch_out = Command::new("git")
        .args(["rev-parse", "--abbrev-ref", "HEAD"])
        .current_dir(&root)
        .output();

    let Ok(out) = branch_out else {
        return GitSummary {
            is_repo: false,
            branch: "main".to_string(),
            changes: Vec::new(),
        };
    };

    if !out.status.success() {
        return GitSummary {
            is_repo: false,
            branch: String::new(),
            changes: Vec::new(),
        };
    }

    let branch = String::from_utf8_lossy(&out.stdout).trim().to_string();
    let status_out = Command::new("git")
        .args(["status", "--porcelain"])
        .current_dir(&root)
        .output();

    let mut changes = Vec::new();
    if let Ok(st) = status_out {
        if st.status.success() {
            for line in String::from_utf8_lossy(&st.stdout).lines() {
                if line.len() >= 3 {
                    let status = line[..2].trim().to_string();
                    let path = line[3..].trim().to_string();
                    changes.push(GitChange { status, path });
                }
            }
        }
    }

    GitSummary {
        is_repo: true,
        branch,
        changes,
    }
}

#[tauri::command]
pub fn get_git_diff(root: String, file_path: Option<String>) -> Result<String, String> {
    let mut cmd = Command::new("git");
    cmd.arg("diff");
    if let Some(fp) = file_path {
        cmd.arg("--").arg(fp);
    }
    let out = cmd
        .current_dir(&root)
        .output()
        .map_err(|e| format!("Failed to run git diff: {}", e))?;
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}
