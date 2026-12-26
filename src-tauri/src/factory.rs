use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use std::time::Instant;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FactorySpec {
    pub id: String,
    pub title: String,
    pub description: String,
    pub acceptance_criteria: Vec<String>,
    /// "level3" | "level4" | "level5"
    pub autonomy_level: String,
    /// "queued" | "planning" | "building" | "verifying" | "passed" | "failed" | "shipped"
    pub status: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HoldoutScenario {
    pub id: String,
    pub name: String,
    pub description: String,
    pub check_command: String,
    pub last_status: Option<String>, // "passed" | "failed"
    pub last_output: Option<String>,
    pub last_duration_ms: Option<u128>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FactoryRunStage {
    pub stage: String,
    pub status: String, // "pending" | "running" | "passed" | "failed"
    pub summary: String,
    pub duration_ms: u128,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FactoryRun {
    pub id: String,
    pub spec_id: String,
    pub spec_title: String,
    pub started_at: String,
    pub status: String,
    pub satisfaction_score: u32,
    pub stages: Vec<FactoryRunStage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FactoryState {
    pub specs: Vec<FactorySpec>,
    pub scenarios: Vec<HoldoutScenario>,
    pub runs: Vec<FactoryRun>,
    pub storage_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScenarioRunResult {
    pub passed: bool,
    pub exit_code: i32,
    pub output: String,
    pub duration_ms: u128,
}

fn factory_dir() -> PathBuf {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    home.join(".racore-ide").join("factory")
}

fn default_state() -> FactoryState {
    let dir = factory_dir();
    FactoryState {
        specs: vec![FactorySpec {
            id: "spec-sample-1".to_string(),
            title: "Add unit test coverage for core utilities".to_string(),
            description: "Ensure critical helpers and backend commands have deterministic automated verification before merging.".to_string(),
            acceptance_criteria: vec![
                "All TypeScript checks pass via npm run build".to_string(),
                "Rust backend compiles cleanly via cargo check".to_string(),
                "Zero regressions introduced in existing modes".to_string(),
            ],
            autonomy_level: "level4".to_string(),
            status: "queued".to_string(),
            created_at: chrono::Local::now().format("%Y-%m-%d %H:%M").to_string(),
        }],
        scenarios: vec![
            HoldoutScenario {
                id: "sc-frontend-build".to_string(),
                name: "Frontend Type-Check & Build".to_string(),
                description: "Verifies TypeScript compilation and Vite production bundle succeed cleanly.".to_string(),
                check_command: "npm run build".to_string(),
                last_status: None,
                last_output: None,
                last_duration_ms: None,
            },
            HoldoutScenario {
                id: "sc-git-clean".to_string(),
                name: "Git Repository Health Check".to_string(),
                description: "Verifies the working tree status and branch integrity.".to_string(),
                check_command: "git status -sb".to_string(),
                last_status: None,
                last_output: None,
                last_duration_ms: None,
            },
        ],
        runs: Vec::new(),
        storage_dir: dir.to_string_lossy().to_string(),
    }
}

#[tauri::command]
pub fn load_factory_state() -> FactoryState {
    let dir = factory_dir();
    let state_path = dir.join("state.json");
    if let Ok(raw) = fs::read_to_string(&state_path) {
        if let Ok(mut st) = serde_json::from_str::<FactoryState>(&raw) {
            st.storage_dir = dir.to_string_lossy().to_string();
            return st;
        }
    }
    default_state()
}

#[tauri::command]
pub fn save_factory_state(state: FactoryState) -> Result<(), String> {
    let dir = factory_dir();
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let json = serde_json::to_string_pretty(&state).map_err(|e| e.to_string())?;
    fs::write(dir.join("state.json"), json).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn run_factory_scenario(cwd: String, command: String) -> Result<ScenarioRunResult, String> {
    tokio::task::spawn_blocking(move || {
        let start = Instant::now();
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

        let duration_ms = start.elapsed().as_millis();
        match output {
            Ok(out) => {
                let stdout = String::from_utf8_lossy(&out.stdout).to_string();
                let stderr = String::from_utf8_lossy(&out.stderr).to_string();
                let combined = if stderr.trim().is_empty() {
                    stdout
                } else if stdout.trim().is_empty() {
                    stderr
                } else {
                    format!("{}\n{}", stdout.trim(), stderr.trim())
                };
                let exit_code = out.status.code().unwrap_or(-1);
                Ok(ScenarioRunResult {
                    passed: out.status.success(),
                    exit_code,
                    output: combined.chars().take(4000).collect(),
                    duration_ms,
                })
            }
            Err(e) => Err(format!("Failed to execute scenario command: {}", e)),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
