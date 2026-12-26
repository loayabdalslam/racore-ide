use crate::ai::emit_stream;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::Instant;
use tauri::AppHandle;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessagePayload {
    pub role: String,
    pub content: String,
}

pub async fn send_openai_stream(
    app: &AppHandle,
    request_id: &str,
    base_url: &str,
    api_key: &str,
    model: &str,
    system_prompt: &str,
    messages: &[ChatMessagePayload],
    start: Instant,
) -> Result<String, String> {
    let client = reqwest::Client::new();
    let trimmed = base_url.trim_end_matches('/');
    let url = if trimmed.ends_with("/chat/completions") {
        trimmed.to_string()
    } else {
        format!("{}/chat/completions", trimmed)
    };

    let mut payload_messages = vec![json!({
        "role": "system",
        "content": system_prompt
    })];
    for msg in messages {
        payload_messages.push(json!({
            "role": msg.role,
            "content": msg.content
        }));
    }

    let mut req = client.post(&url).json(&json!({
        "model": model,
        "messages": payload_messages,
        "temperature": 0.2,
        "stream": true,
    }));

    if !api_key.trim().is_empty() {
        req = req.bearer_auth(api_key.trim());
    }

    let mut resp = req
        .send()
        .await
        .map_err(|e| format!("API request failed ({}): {}", url, e))?;

    let status = resp.status();
    if !status.is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("HTTP {} from {}: {}", status, url, body));
    }

    emit_stream(app, request_id, "status", format!("Streaming from {} ({})", model, status), None, start.elapsed().as_millis());

    let mut full_text = String::new();
    let mut buffer = String::new();

    while let Some(chunk) = resp.chunk().await.map_err(|e| e.to_string())? {
        buffer.push_str(&String::from_utf8_lossy(&chunk));
        while let Some(pos) = buffer.find('\n') {
            let line = buffer[..pos].trim().to_string();
            buffer = buffer[pos + 1..].to_string();
            if line.is_empty() || line.starts_with(':') {
                continue;
            }
            let Some(data) = line.strip_prefix("data:") else {
                continue;
            };
            let data = data.trim();
            if data == "[DONE]" {
                return Ok(full_text);
            }
            let Ok(val) = serde_json::from_str::<Value>(data) else {
                continue;
            };
            let delta = &val["choices"][0]["delta"];
            if let Some(thinking) = delta["reasoning_content"].as_str() {
                if !thinking.is_empty() {
                    emit_stream(app, request_id, "thinking", thinking, None, start.elapsed().as_millis());
                }
            }
            if let Some(content) = delta["content"].as_str() {
                if !content.is_empty() {
                    full_text.push_str(content);
                    emit_stream(app, request_id, "text", content, None, start.elapsed().as_millis());
                }
            }
            if let Some(tcs) = delta["tool_calls"].as_array() {
                for tc in tcs {
                    let tname = tc["function"]["name"].as_str().map(|s| s.to_string());
                    let args = tc["function"]["arguments"].as_str().unwrap_or("");
                    if tname.is_some() || !args.is_empty() {
                        emit_stream(app, request_id, "tool_call", args, tname, start.elapsed().as_millis());
                    }
                }
            }
        }
    }

    Ok(full_text)
}

pub async fn send_anthropic_stream(
    app: &AppHandle,
    request_id: &str,
    base_url: &str,
    api_key: &str,
    model: &str,
    system_prompt: &str,
    messages: &[ChatMessagePayload],
    start: Instant,
) -> Result<String, String> {
    if api_key.trim().is_empty() {
        return Err("Anthropic API key is required.".to_string());
    }
    let client = reqwest::Client::new();
    let trimmed = base_url.trim_end_matches('/');
    let url = if trimmed.ends_with("/messages") {
        trimmed.to_string()
    } else {
        format!("{}/messages", trimmed)
    };

    let payload_messages: Vec<Value> = messages
        .iter()
        .map(|m| {
            json!({
                "role": if m.role == "assistant" { "assistant" } else { "user" },
                "content": m.content
            })
        })
        .collect();

    let mut resp = client
        .post(&url)
        .header("x-api-key", api_key.trim())
        .header("anthropic-version", "2023-06-01")
        .json(&json!({
            "model": model,
            "max_tokens": 4096,
            "system": system_prompt,
            "messages": payload_messages,
            "stream": true,
        }))
        .send()
        .await
        .map_err(|e| format!("Anthropic request failed: {}", e))?;

    let status = resp.status();
    if !status.is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("HTTP {} from Anthropic: {}", status, body));
    }

    emit_stream(app, request_id, "status", format!("Streaming Anthropic {}...", model), None, start.elapsed().as_millis());

    let mut full_text = String::new();
    let mut buffer = String::new();

    while let Some(chunk) = resp.chunk().await.map_err(|e| e.to_string())? {
        buffer.push_str(&String::from_utf8_lossy(&chunk));
        while let Some(pos) = buffer.find('\n') {
            let line = buffer[..pos].trim().to_string();
            buffer = buffer[pos + 1..].to_string();
            let Some(data) = line.strip_prefix("data:") else {
                continue;
            };
            let data = data.trim();
            if data.is_empty() {
                continue;
            }
            let Ok(val) = serde_json::from_str::<Value>(data) else {
                continue;
            };
            let ev_type = val["type"].as_str().unwrap_or("");
            match ev_type {
                "content_block_start" => {
                    if val["content_block"]["type"].as_str() == Some("tool_use") {
                        let tname = val["content_block"]["name"].as_str().map(|s| s.to_string());
                        emit_stream(app, request_id, "tool_call", "Invoking tool...", tname, start.elapsed().as_millis());
                    }
                }
                "content_block_delta" => {
                    let dtype = val["delta"]["type"].as_str().unwrap_or("");
                    if dtype == "text_delta" {
                        if let Some(txt) = val["delta"]["text"].as_str() {
                            full_text.push_str(txt);
                            emit_stream(app, request_id, "text", txt, None, start.elapsed().as_millis());
                        }
                    } else if dtype == "thinking_delta" {
                        if let Some(th) = val["delta"]["thinking"].as_str() {
                            emit_stream(app, request_id, "thinking", th, None, start.elapsed().as_millis());
                        }
                    } else if dtype == "input_json_delta" {
                        if let Some(part) = val["delta"]["partial_json"].as_str() {
                            emit_stream(app, request_id, "tool_call", part, None, start.elapsed().as_millis());
                        }
                    }
                }
                "message_stop" => {
                    return Ok(full_text);
                }
                _ => {}
            }
        }
    }

    Ok(full_text)
}

pub async fn list_ollama_models(base_url: &str) -> Result<Vec<String>, String> {
    let client = reqwest::Client::new();
    let root = base_url
        .trim_end_matches('/')
        .trim_end_matches("/v1")
        .trim_end_matches('/');
    let url = format!("{}/api/tags", root);
    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Could not reach local Ollama at {}: {}", url, e))?;
    let val: Value = resp.json().await.map_err(|e| e.to_string())?;
    let mut models = Vec::new();
    if let Some(arr) = val["models"].as_array() {
        for item in arr {
            if let Some(name) = item["name"].as_str() {
                models.push(name.to_string());
            }
        }
    }
    Ok(models)
}

pub async fn list_openai_models(base_url: &str, api_key: &str) -> Result<Vec<String>, String> {
    let client = reqwest::Client::new();
    let trimmed = base_url.trim_end_matches('/');
    let url = if trimmed.ends_with("/models") {
        trimmed.to_string()
    } else {
        format!("{}/models", trimmed)
    };
    let mut req = client.get(&url).timeout(std::time::Duration::from_secs(8));
    if !api_key.trim().is_empty() {
        req = req.bearer_auth(api_key.trim());
    }
    let resp = req
        .send()
        .await
        .map_err(|e| format!("Could not fetch models from {}: {}", url, e))?;
    if !resp.status().is_success() {
        return Err(format!("HTTP {} from {}", resp.status(), url));
    }
    let val: Value = resp.json().await.map_err(|e| e.to_string())?;
    let mut models = Vec::new();
    if let Some(arr) = val["data"].as_array() {
        for item in arr {
            if let Some(id) = item["id"].as_str() {
                models.push(id.to_string());
            }
        }
    }
    models.sort();
    models.truncate(120);
    Ok(models)
}

pub async fn list_anthropic_models(base_url: &str, api_key: &str) -> Result<Vec<String>, String> {
    if api_key.trim().is_empty() {
        return Ok(vec![
            "claude-sonnet-4-20250514".to_string(),
            "claude-opus-4-20250514".to_string(),
            "claude-3-7-sonnet-20250219".to_string(),
            "claude-3-5-haiku-20241022".to_string(),
        ]);
    }
    let client = reqwest::Client::new();
    let url = format!("{}/models", base_url.trim_end_matches('/'));
    let resp = client
        .get(&url)
        .header("x-api-key", api_key.trim())
        .header("anthropic-version", "2023-06-01")
        .timeout(std::time::Duration::from_secs(8))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let val: Value = resp.json().await.map_err(|e| e.to_string())?;
    let mut models = Vec::new();
    if let Some(arr) = val["data"].as_array() {
        for item in arr {
            if let Some(id) = item["id"].as_str() {
                models.push(id.to_string());
            }
        }
    }
    Ok(models)
}
