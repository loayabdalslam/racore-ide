pub mod acp_client;
pub mod api_client;
pub mod cli_agent;

use api_client::ChatMessagePayload;
use cli_agent::DetectedCliAgent;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiStreamEvent {
    pub request_id: String,
    /// "status" | "thinking" | "text" | "tool_call" | "tool_result" | "error" | "done"
    pub kind: String,
    pub content: String,
    pub tool_name: Option<String>,
    pub elapsed_ms: u128,
}

pub fn emit_stream(
    app: &AppHandle,
    request_id: &str,
    kind: &str,
    content: impl Into<String>,
    tool_name: Option<String>,
    elapsed_ms: u128,
) {
    let _ = app.emit(
        "ai-stream-event",
        AiStreamEvent {
            request_id: request_id.to_string(),
            kind: kind.to_string(),
            content: content.into(),
            tool_name,
            elapsed_ms,
        },
    );
}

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
    #[serde(default)]
    pub thinking_level: Option<String>,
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
                    thinking_level: Some("medium".to_string()),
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
                    thinking_level: Some("medium".to_string()),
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
                    thinking_level: Some("medium".to_string()),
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
                    thinking_level: Some("medium".to_string()),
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
                    thinking_level: Some("medium".to_string()),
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
                    thinking_level: Some("medium".to_string()),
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
                    thinking_level: Some("medium".to_string()),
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
                    thinking_level: Some("medium".to_string()),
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
pub async fn fetch_provider_models(profile: AiBackendProfile) -> Result<Vec<String>, String> {
    match profile.kind.as_str() {
        "local" => {
            if let Ok(m) = api_client::list_ollama_models(&profile.base_url).await {
                if !m.is_empty() {
                    return Ok(m);
                }
            }
            api_client::list_openai_models(&profile.base_url, &profile.api_key).await
        }
        "api" => {
            if profile.protocol == "anthropic" {
                api_client::list_anthropic_models(&profile.base_url, &profile.api_key).await
            } else {
                api_client::list_openai_models(&profile.base_url, &profile.api_key).await
            }
        }
        _ => {
            let hint = format!("{} {} {}", profile.name, profile.command, profile.id).to_lowercase();
            if hint.contains("antigravity") || hint.contains("gemini") || hint.contains("agy") {
                Ok(vec![
                    "gemini-2.5-pro".to_string(),
                    "gemini-2.5-flash".to_string(),
                    "claude-sonnet-4".to_string(),
                    "claude-opus-4".to_string(),
                ])
            } else if hint.contains("codex") {
                Ok(vec![
                    "gpt-5-codex".to_string(),
                    "gpt-4.1".to_string(),
                    "o4-mini".to_string(),
                    "o3".to_string(),
                ])
            } else if hint.contains("claude") {
                Ok(vec![
                    "claude-sonnet-4".to_string(),
                    "claude-opus-4".to_string(),
                    "claude-3-7-sonnet".to_string(),
                    "claude-3-5-haiku".to_string(),
                ])
            } else if hint.contains("goose") {
                Ok(vec![
                    "goose-default".to_string(),
                    "claude-sonnet-4".to_string(),
                    "gpt-4.1".to_string(),
                ])
            } else {
                Ok(vec![profile.model.clone()])
            }
        }
    }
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
pub fn reset_acp_session(session_key: Option<String>) {
    acp_client::reset_acp_session(session_key);
}

#[tauri::command]
pub async fn send_ai_prompt(
    app: AppHandle,
    profile: AiBackendProfile,
    system_prompt: String,
    messages: Vec<ChatMessagePayload>,
    cwd: String,
    request_id: Option<String>,
    session_key: Option<String>,
) -> Result<String, String> {
    let rid = request_id.unwrap_or_else(|| format!("req-{}", chrono::Utc::now().timestamp_millis()));
    let start = std::time::Instant::now();
    emit_stream(
        &app,
        &rid,
        "status",
        format!("Connecting to {} ({})...", profile.name, profile.kind.to_uppercase()),
        None,
        0,
    );

    let result = match profile.kind.as_str() {
        "api" | "local" => {
            if profile.protocol == "anthropic" {
                api_client::send_anthropic_stream(
                    &app,
                    &rid,
                    &profile.base_url,
                    &profile.api_key,
                    &profile.model,
                    &system_prompt,
                    &messages,
                    start,
                )
                .await
            } else {
                api_client::send_openai_stream(
                    &app,
                    &rid,
                    &profile.base_url,
                    &profile.api_key,
                    &profile.model,
                    &system_prompt,
                    &messages,
                    start,
                )
                .await
            }
        }
        "cli" => {
            let prompt = messages
                .last()
                .map(|m| m.content.clone())
                .unwrap_or_default();
            cli_agent::run_cli_agent_stream(app.clone(), rid.clone(), profile.command, profile.args, prompt, cwd, start).await
        }
        "acp" => {
            let prompt = messages
                .last()
                .map(|m| m.content.clone())
                .unwrap_or_default();
            let skey = session_key
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| format!("{}::{}::{}", profile.id, profile.command, cwd));
            acp_client::run_acp_prompt_stream(app.clone(), rid.clone(), skey, profile.command, profile.args, cwd, prompt, start).await
        }
        other => Err(format!("Unsupported AI backend kind: {}", other)),
    };

    match &result {
        Ok(_) => emit_stream(&app, &rid, "done", "Completed", None, start.elapsed().as_millis()),
        Err(e) => emit_stream(&app, &rid, "error", e.clone(), None, start.elapsed().as_millis()),
    }

    result
}
