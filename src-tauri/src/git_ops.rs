use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitChange {
    pub status: String,
    pub path: String,
    pub staged: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitCommit {
    pub hash: String,
    pub short_hash: String,
    pub message: String,
    pub author: String,
    pub date: String,
    pub graph: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitSummary {
    pub is_repo: bool,
    pub branch: String,
    pub changes: Vec<GitChange>,
    pub staged_changes: Vec<GitChange>,
    pub commits: Vec<GitCommit>,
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
            branch: String::new(),
            changes: Vec::new(),
            staged_changes: Vec::new(),
            commits: Vec::new(),
        };
    };

    if !out.status.success() {
        return GitSummary {
            is_repo: false,
            branch: String::new(),
            changes: Vec::new(),
            staged_changes: Vec::new(),
            commits: Vec::new(),
        };
    }

    let branch = String::from_utf8_lossy(&out.stdout).trim().to_string();
    let status_out = Command::new("git")
        .args(["status", "--porcelain"])
        .current_dir(&root)
        .output();

    let mut changes = Vec::new();
    let mut staged_changes = Vec::new();

    if let Ok(st) = status_out {
        if st.status.success() {
            for line in String::from_utf8_lossy(&st.stdout).lines() {
                if line.len() < 4 {
                    continue;
                }
                let chars: Vec<char> = line.chars().collect();
                let x = chars[0];
                let y = chars[1];
                let path = line[3..].trim().trim_matches('"').to_string();

                if x != ' ' && x != '?' {
                    staged_changes.push(GitChange {
                        status: x.to_string(),
                        path: path.clone(),
                        staged: true,
                    });
                }
                if y != ' ' || x == '?' {
                    changes.push(GitChange {
                        status: if x == '?' { "U".to_string() } else { y.to_string() },
                        path,
                        staged: false,
                    });
                }
            }
        }
    }

    let mut commits = Vec::new();
    let log_out = Command::new("git")
        .args([
            "log",
            "-n",
            "20",
            "--pretty=format:%H||%h||%s||%an||%ar",
        ])
        .current_dir(&root)
        .output();

    if let Ok(lo) = log_out {
        if lo.status.success() {
            for (idx, line) in String::from_utf8_lossy(&lo.stdout).lines().enumerate() {
                let parts: Vec<&str> = line.split("||").collect();
                if parts.len() >= 5 {
                    commits.push(GitCommit {
                        hash: parts[0].to_string(),
                        short_hash: parts[1].to_string(),
                        message: parts[2].to_string(),
                        author: parts[3].to_string(),
                        date: parts[4].to_string(),
                        graph: if idx == 0 { "●".to_string() } else { "│●".to_string() },
                    });
                }
            }
        }
    }

    GitSummary {
        is_repo: true,
        branch,
        changes,
        staged_changes,
        commits,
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

#[tauri::command]
pub fn git_stage_file(root: String, file_path: String) -> Result<(), String> {
    let out = Command::new("git")
        .args(["add", "--", &file_path])
        .current_dir(&root)
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).to_string())
    }
}

#[tauri::command]
pub fn git_unstage_file(root: String, file_path: String) -> Result<(), String> {
    let out = Command::new("git")
        .args(["restore", "--staged", "--", &file_path])
        .current_dir(&root)
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).to_string())
    }
}

#[tauri::command]
pub fn git_stage_all(root: String) -> Result<(), String> {
    let out = Command::new("git")
        .args(["add", "-A"])
        .current_dir(&root)
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).to_string())
    }
}

#[tauri::command]
pub fn git_unstage_all(root: String) -> Result<(), String> {
    let out = Command::new("git")
        .args(["restore", "--staged", "."])
        .current_dir(&root)
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).to_string())
    }
}

#[tauri::command]
pub fn git_discard_file(root: String, file_path: String) -> Result<(), String> {
    let out = Command::new("git")
        .args(["checkout", "--", &file_path])
        .current_dir(&root)
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).to_string())
    }
}

#[tauri::command]
pub fn git_commit(root: String, message: String) -> Result<String, String> {
    let msg = message.trim();
    if msg.is_empty() {
        return Err("Commit message cannot be empty.".to_string());
    }
    let out = Command::new("git")
        .args(["commit", "-m", msg])
        .current_dir(&root)
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).to_string())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).to_string())
    }
}

#[tauri::command]
pub fn git_sync(root: String, action: String) -> Result<String, String> {
    let args = match action.as_str() {
        "pull" => vec!["pull"],
        "push" => vec!["push"],
        _ => return Err("Unknown sync action".to_string()),
    };
    let out = Command::new("git")
        .args(&args)
        .current_dir(&root)
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).to_string())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).to_string())
    }
}
