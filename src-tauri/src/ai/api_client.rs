use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessagePayload {
    pub role: String,
    pub content: String,
}

pub async fn send_openai_compatible(
    base_url: &str,
    api_key: &str,
    model: &str,
    system_prompt: &str,
    messages: &[ChatMessagePayload],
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
    }));

    if !api_key.trim().is_empty() {
        req = req.bearer_auth(api_key.trim());
    }

    let resp = req
        .send()
        .await
        .map_err(|e| format!("API request failed ({}): {}", url, e))?;

    let status = resp.status();
    let body = resp.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("HTTP {} from {}: {}", status, url, body));
    }

    let parsed: Value = serde_json::from_str(&body)
        .map_err(|e| format!("Invalid JSON response: {} ({})", e, body))?;

    parsed["choices"][0]["message"]["content"]
        .as_str()
        .map(|s| s.to_string())
        .ok_or_else(|| format!("Unexpected OpenAI response format: {}", body))
}

pub async fn send_anthropic(
    base_url: &str,
    api_key: &str,
    model: &str,
    system_prompt: &str,
    messages: &[ChatMessagePayload],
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

    let resp = client
        .post(&url)
        .header("x-api-key", api_key.trim())
        .header("anthropic-version", "2023-06-01")
        .json(&json!({
            "model": model,
            "max_tokens": 4096,
            "system": system_prompt,
            "messages": payload_messages,
        }))
        .send()
        .await
        .map_err(|e| format!("Anthropic request failed: {}", e))?;

    let status = resp.status();
    let body = resp.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("HTTP {} from Anthropic: {}", status, body));
    }

    let parsed: Value = serde_json::from_str(&body)
        .map_err(|e| format!("Invalid Anthropic JSON: {} ({})", e, body))?;

    parsed["content"][0]["text"]
        .as_str()
        .map(|s| s.to_string())
        .ok_or_else(|| format!("Unexpected Anthropic response format: {}", body))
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
