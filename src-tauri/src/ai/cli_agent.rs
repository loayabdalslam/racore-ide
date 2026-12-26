use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedCliAgent {
    pub id: String,
    pub label: String,
    pub command: String,
    pub installed: bool,
}

fn check_exists(cmd: &str) -> bool {
    #[cfg(target_os = "windows")]
    {
        Command::new("where")
            .arg(cmd)
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Command::new("which")
            .arg(cmd)
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
}

pub fn detect_installed_cli_agents() -> Vec<DetectedCliAgent> {
    let candidates = [
        ("claude", "Claude Code CLI", "claude"),
        ("codex", "OpenAI Codex CLI", "codex"),
        ("gemini", "Gemini CLI", "gemini"),
        ("aider", "Aider CLI", "aider"),
        ("ollama", "Ollama CLI", "ollama"),
    ];
    candidates
        .iter()
        .map(|(id, label, cmd)| DetectedCliAgent {
            id: id.to_string(),
            label: label.to_string(),
            command: cmd.to_string(),
            installed: check_exists(cmd),
        })
        .collect()
}

pub async fn run_cli_agent(
    command: String,
    args: Vec<String>,
    prompt: String,
    cwd: String,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let mut cmd = Command::new(&command);
        cmd.args(&args).current_dir(&cwd);

        // Pass prompt as stdin or final arg depending on convention
        let out = if args.iter().any(|a| a == "-p" || a == "--print" || a == "--prompt") {
            cmd.arg(&prompt).output()
        } else {
            use std::io::Write;
            use std::process::Stdio;
            let mut child = cmd
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped())
                .spawn()
                .map_err(|e| format!("Failed to start CLI agent '{}': {}", command, e))?;
            if let Some(mut stdin) = child.stdin.take() {
                let _ = stdin.write_all(prompt.as_bytes());
            }
            child.wait_with_output()
        };

        match out {
            Ok(o) => {
                let stdout = String::from_utf8_lossy(&o.stdout).to_string();
                let stderr = String::from_utf8_lossy(&o.stderr).to_string();
                if !o.status.success() && stdout.trim().is_empty() {
                    Err(format!("CLI agent '{}' exited with {:?}: {}", command, o.status.code(), stderr))
                } else if stdout.trim().is_empty() {
                    Ok(stderr)
                } else {
                    Ok(stdout)
                }
            }
            Err(e) => Err(format!("Failed to run CLI agent '{}': {}", command, e)),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
