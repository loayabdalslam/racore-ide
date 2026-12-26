use crate::ai::emit_stream;
use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader, Write};
use std::process::{Command, Stdio};
use std::time::Instant;
use tauri::AppHandle;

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

pub async fn run_cli_agent_stream(
    app: AppHandle,
    request_id: String,
    command: String,
    args: Vec<String>,
    prompt: String,
    cwd: String,
    start: Instant,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let mut cmd = Command::new(&command);
        cmd.args(&args)
            .current_dir(&cwd)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());

        let pass_arg = args.iter().any(|a| a == "-p" || a == "--print" || a == "--prompt");
        if pass_arg {
            cmd.arg(&prompt);
        } else {
            cmd.stdin(Stdio::piped());
        }

        emit_stream(
            &app,
            &request_id,
            "status",
            format!("Spawning CLI agent: {} {}", command, args.join(" ")),
            Some(command.clone()),
            start.elapsed().as_millis(),
        );

        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Failed to start CLI agent '{}': {}", command, e))?;

        if !pass_arg {
            if let Some(mut stdin) = child.stdin.take() {
                let _ = stdin.write_all(prompt.as_bytes());
            }
        }

        let mut full_out = String::new();
        if let Some(stdout) = child.stdout.take() {
            let reader = BufReader::new(stdout);
            for line in reader.lines().flatten() {
                let chunk = format!("{}\n", line);
                full_out.push_str(&chunk);
                emit_stream(
                    &app,
                    &request_id,
                    "text",
                    chunk,
                    None,
                    start.elapsed().as_millis(),
                );
            }
        }

        let status = child.wait().map_err(|e| e.to_string())?;
        if !status.success() && full_out.trim().is_empty() {
            let mut err_text = String::new();
            if let Some(stderr) = child.stderr.take() {
                for line in BufReader::new(stderr).lines().flatten() {
                    err_text.push_str(&line);
                    err_text.push('\n');
                }
            }
            return Err(format!("CLI agent '{}' exited with {:?}: {}", command, status.code(), err_text));
        }

        Ok(full_out)
    })
    .await
    .map_err(|e| e.to_string())?
}
