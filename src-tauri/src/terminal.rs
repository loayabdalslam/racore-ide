use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TerminalResult {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
    pub shell: String,
}

#[tauri::command]
pub async fn run_terminal_command(
    cwd: String,
    command: String,
    shell: Option<String>,
) -> Result<TerminalResult, String> {
    let sh = shell.unwrap_or_else(|| {
        if cfg!(target_os = "windows") {
            "powershell".to_string()
        } else {
            "sh".to_string()
        }
    });

    tokio::task::spawn_blocking(move || {
        let mut cmd = match sh.as_str() {
            "pwsh" => {
                let mut c = Command::new("pwsh");
                c.args(["-NoProfile", "-NonInteractive", "-Command", &command]);
                c
            }
            "cmd" => {
                let mut c = Command::new("cmd");
                c.args(["/C", &command]);
                c
            }
            "bash" => {
                let mut c = Command::new("bash");
                c.args(["-c", &command]);
                c
            }
            "wsl" => {
                let mut c = Command::new("wsl");
                c.args(["bash", "-c", &command]);
                c
            }
            "node" => {
                let mut c = Command::new("node");
                c.args(["-e", &command]);
                c
            }
            "python" => {
                let mut c = Command::new("python");
                c.args(["-c", &command]);
                c
            }
            "sh" => {
                let mut c = Command::new("sh");
                c.args(["-c", &command]);
                c
            }
            _ => {
                let mut c = Command::new("powershell");
                c.args(["-NoProfile", "-NonInteractive", "-Command", &command]);
                c
            }
        };

        let output = cmd.current_dir(&cwd).output();

        match output {
            Ok(out) => Ok(TerminalResult {
                stdout: String::from_utf8_lossy(&out.stdout).to_string(),
                stderr: String::from_utf8_lossy(&out.stderr).to_string(),
                exit_code: out.status.code().unwrap_or(-1),
                shell: sh,
            }),
            Err(e) => Err(format!("Failed to execute '{}' command: {}", sh, e)),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
