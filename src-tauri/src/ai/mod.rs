pub mod acp_client;
pub mod api_client;
pub mod cli_agent;

use api_client::ChatMessagePayload;
use cli_agent::DetectedCliAgent;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiBackendProfile {
    pub id: String,
    pub name: String,
    /// "api" | "local" | "cli" | "acp"
    pub kind: String,
    /// "openai" | "anthropic" | "ollama" | "custom"
    pub protocol: String,
    pub base_url: String,
    pub api_key: String,
    pub model: String,
    pub command: String,
    pub args: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiConfig {
    pub active_profile_id: String,
    pub profiles: Vec<AiBackendProfile>,
}

impl Default for AiConfig {
    fn default() -> Self {
        Self {
            active_profile_id: "local-ollama".to_string(),
            profiles: vec![
                AiBackendProfile {
                    id: "local-ollama".to_string(),
                    name: "Ollama (Local)".to_string(),
                    kind: "local".to_string(),
                    protocol: "openai".to_string(),
                    base_url: "http://localhost:11434/v1".to_string(),
                    api_key: String::new(),
                    model: "qwen2.5-coder:7b".to_string(),
                    command: String::new(),
                    args: Vec::new(),
                },
                AiBackendProfile {
                    id: "openai-api".to_string(),
                    name: "OpenAI API".to_string(),
                    kind: "api".to_string(),
                    protocol: "openai".to_string(),
                    base_url: "https://api.openai.com/v1".to_string(),
                    api_key: String::new(),
                    model: "gpt-4.1".to_string(),
                    command: String::new(),
                    args: Vec::new(),
                },
                AiBackendProfile {
                    id: "anthropic-api".to_string(),
                    name: "Anthropic Claude API".to_string(),
                    kind: "api".to_string(),
                    protocol: "anthropic".to_string(),
                    base_url: "https://api.anthropic.com/v1".to_string(),
                    api_key: String::new(),
                    model: "claude-sonnet-4-20250514".to_string(),
                    command: String::new(),
                    args: Vec::new(),
                },
                AiBackendProfile {
                    id: "openrouter-api".to_string(),
                    name: "OpenRouter API".to_string(),
                    kind: "api".to_string(),
                    protocol: "openai".to_string(),
                    base_url: "https://openrouter.ai/api/v1".to_string(),
                    api_key: String::new(),
                    model: "anthropic/claude-sonnet-4".to_string(),
                    command: String::new(),
                    args: Vec::new(),
                },
                AiBackendProfile {
                    id: "cli-claude".to_string(),
                    name: "Claude Code (CLI)".to_string(),
                    kind: "cli".to_string(),
                    protocol: "custom".to_string(),
                    base_url: String::new(),
                    api_key: String::new(),
                    model: "claude".to_string(),
                    command: "claude".to_string(),
                    args: vec!["-p".to_string()],
                },
                AiBackendProfile {
                    id: "cli-codex".to_string(),
                    name: "Codex (CLI)".to_string(),
                    kind: "cli".to_string(),
                    protocol: "custom".to_string(),
                    base_url: String::new(),
                    api_key: String::new(),
                    model: "codex".to_string(),
                    command: "codex".to_string(),
                    args: vec!["exec".to_string()],
                },
                AiBackendProfile {
                    id: "cli-gemini".to_string(),
                    name: "Gemini (CLI)".to_string(),
                    kind: "cli".to_string(),
                    protocol: "custom".to_string(),
                    base_url: String::new(),
                    api_key: String::new(),
                    model: "gemini".to_string(),
                    command: "gemini".to_string(),
                    args: vec!["-p".to_string()],
                },
                AiBackendProfile {
                    id: "acp-default".to_string(),
                    name: "ACP Agent (stdio)".to_string(),
                    kind: "acp".to_string(),
                    protocol: "custom".to_string(),
                    base_url: String::new(),
                    api_key: String::new(),
                    model: "acp".to_string(),
                    command: "npx".to_string(),
                    args: vec!["-y".to_string(), "@zed-industries/claude-code-acp".to_string()],
                },
            ],
        }
    }
}

fn config_path() -> PathBuf {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    home.join(".racore-ide").join("ai_config.json")
}

#[tauri::command]
pub fn load_ai_config() -> AiConfig {
    let path = config_path();
    if let Ok(text) = fs::read_to_string(&path) {
        if let Ok(cfg) = serde_json::from_str::<AiConfig>(&text) {
            return cfg;
        }
    }
    AiConfig::default()
}

#[tauri::command]
pub fn save_ai_config(config: AiConfig) -> Result<(), String> {
    let path = config_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn detect_cli_agents() -> Vec<DetectedCliAgent> {
    cli_agent::detect_installed_cli_agents()
}

#[tauri::command]
pub async fn fetch_local_models(base_url: String) -> Result<Vec<String>, String> {
    api_client::list_ollama_models(&base_url).await
}

#[tauri::command]
pub async fn test_acp_connection(
    command: String,
    args: Vec<String>,
    cwd: String,
) -> Result<acp_client::AcpTestResult, String> {
    acp_client::test_acp_connection(command, args, cwd).await
}

#[tauri::command]
pub async fn send_ai_prompt(
    profile: AiBackendProfile,
    system_prompt: String,
    messages: Vec<ChatMessagePayload>,
    cwd: String,
) -> Result<String, String> {
    match profile.kind.as_str() {
        "api" | "local" => {
            if profile.protocol == "anthropic" {
                api_client::send_anthropic(
                    &profile.base_url,
                    &profile.api_key,
                    &profile.model,
                    &system_prompt,
                    &messages,
                )
                .await
            } else {
                api_client::send_openai_compatible(
                    &profile.base_url,
                    &profile.api_key,
                    &profile.model,
                    &system_prompt,
                    &messages,
                )
                .await
            }
        }
        "cli" => {
            let prompt = messages
                .last()
                .map(|m| m.content.clone())
                .unwrap_or_default();
            cli_agent::run_cli_agent(profile.command, profile.args, prompt, cwd).await
        }
        "acp" => {
            let prompt = messages
                .last()
                .map(|m| m.content.clone())
                .unwrap_or_default();
            acp_client::run_acp_prompt(profile.command, profile.args, cwd, prompt).await
        }
        other => Err(format!("Unsupported AI backend kind: {}", other)),
    }
}
