use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TerminalResult {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
}

#[tauri::command]
pub async fn run_terminal_command(cwd: String, command: String) -> Result<TerminalResult, String> {
    tokio::task::spawn_blocking(move || {
        #[cfg(target_os = "windows")]
        let output = Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", &command])
            .current_dir(&cwd)
            .output();

        #[cfg(not(target_os = "windows"))]
        let output = Command::new("sh")
            .args(["-c", &command])
            .current_dir(&cwd)
            .output();

        match output {
            Ok(out) => Ok(TerminalResult {
                stdout: String::from_utf8_lossy(&out.stdout).to_string(),
                stderr: String::from_utf8_lossy(&out.stderr).to_string(),
                exit_code: out.status.code().unwrap_or(-1),
            }),
            Err(e) => Err(format!("Failed to execute command: {}", e)),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
