use crate::ai::emit_stream;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Write};
use std::process::{Command, Stdio};
use std::time::Instant;
use tauri::AppHandle;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AcpTestResult {
    pub ok: bool,
    pub latency_ms: u128,
    pub protocol_version: String,
    pub agent_info: String,
    pub capabilities: String,
    pub message: String,
}

/// Tests an ACP (Agent Client Protocol) script/server or HTTP endpoint live from inside Racore++.
pub async fn test_acp_connection(
    command: String,
    args: Vec<String>,
    cwd: String,
) -> Result<AcpTestResult, String> {
    tokio::task::spawn_blocking(move || {
        let start = Instant::now();

        // Check if user passed an HTTP/WS URL instead of stdio command
        if command.starts_with("http://") || command.starts_with("https://") {
            let rt = tokio::runtime::Handle::current();
            let resp = rt.block_on(async {
                reqwest::Client::new()
                    .get(&command)
                    .timeout(std::time::Duration::from_secs(6))
                    .send()
                    .await
            });
            let elapsed = start.elapsed().as_millis();
            return match resp {
                Ok(r) => Ok(AcpTestResult {
                    ok: r.status().is_success() || r.status().as_u16() < 500,
                    latency_ms: elapsed,
                    protocol_version: "HTTP".to_string(),
                    agent_info: command,
                    capabilities: format!("HTTP {}", r.status()),
                    message: format!("Endpoint reachable ({}ms, status {})", elapsed, r.status()),
                }),
                Err(e) => Ok(AcpTestResult {
                    ok: false,
                    latency_ms: elapsed,
                    protocol_version: "HTTP".to_string(),
                    agent_info: command,
                    capabilities: String::new(),
                    message: format!("Network error: {}", e),
                }),
            };
        }

        let mut child = match Command::new(&command)
            .args(&args)
            .current_dir(&cwd)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
        {
            Ok(c) => c,
            Err(e) => {
                return Ok(AcpTestResult {
                    ok: false,
                    latency_ms: start.elapsed().as_millis(),
                    protocol_version: String::new(),
                    agent_info: command.clone(),
                    capabilities: String::new(),
                    message: format!("Failed to spawn '{}': {}. Make sure the command is installed and on PATH.", command, e),
                });
            }
        };

        let Some(mut stdin) = child.stdin.take() else {
            let _ = child.kill();
            return Err("Failed to open ACP stdin".to_string());
        };
        let Some(stdout) = child.stdout.take() else {
            let _ = child.kill();
            return Err("Failed to open ACP stdout".to_string());
        };

        let init_msg = json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": 1,
                "clientCapabilities": {
                    "fs": { "readTextFile": true, "writeTextFile": true },
                    "terminal": true
                }
            }
        });
        let _ = writeln!(stdin, "{}", init_msg);
        let _ = stdin.flush();

        let mut reader = BufReader::new(stdout);
        let mut line = String::new();
        let mut ok = false;
        let mut proto = "unknown".to_string();
        let mut info = command.clone();
        let mut caps = String::new();
        let mut message = "No initialize response received from ACP script.".to_string();

        for _ in 0..8 {
            line.clear();
            let Ok(n) = reader.read_line(&mut line) else { break };
            if n == 0 {
                break;
            }
            if let Ok(val) = serde_json::from_str::<Value>(line.trim()) {
                if val.get("id").and_then(|v| v.as_i64()) == Some(1) {
                    if let Some(res) = val.get("result") {
                        ok = true;
                        proto = res
                            .get("protocolVersion")
                            .map(|v| v.to_string())
                            .unwrap_or_else(|| "1".to_string());
                        if let Some(ai) = res.get("agentInfo") {
                            info = format!(
                                "{} {}",
                                ai["name"].as_str().unwrap_or("ACP Agent"),
                                ai["version"].as_str().unwrap_or("")
                            )
                            .trim()
                            .to_string();
                        }
                        if let Some(ac) = res.get("agentCapabilities") {
                            caps = ac.to_string();
                        }
                        message = "ACP JSON-RPC handshake succeeded!".to_string();
                    } else if let Some(err) = val.get("error") {
                        message = format!("ACP returned error: {}", err);
                    }
                    break;
                }
            }
        }

        let _ = child.kill();
        Ok(AcpTestResult {
            ok,
            latency_ms: start.elapsed().as_millis(),
            protocol_version: proto,
            agent_info: info,
            capabilities: caps,
            message,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Runs a single ACP (Agent Client Protocol) JSON-RPC 2.0 session turn over stdio
/// with real-time streaming for status, thinking, tool calls, tool results, and text chunks.
pub async fn run_acp_prompt_stream(
    app: AppHandle,
    request_id: String,
    command: String,
    args: Vec<String>,
    cwd: String,
    prompt: String,
    start: Instant,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        emit_stream(
            &app,
            &request_id,
            "status",
            format!("Starting ACP server: {} {}", command, args.join(" ")),
            Some(command.clone()),
            start.elapsed().as_millis(),
        );

        let mut child = Command::new(&command)
            .args(&args)
            .current_dir(&cwd)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|e| format!("Failed to spawn ACP server '{}': {}", command, e))?;

        let mut stdin = child
            .stdin
            .take()
            .ok_or_else(|| "Failed to open ACP stdin".to_string())?;
        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| "Failed to open ACP stdout".to_string())?;
        let mut reader = BufReader::new(stdout);

        let send = |stdin: &mut std::process::ChildStdin, msg: Value| -> Result<(), String> {
            let line = format!("{}\n", serde_json::to_string(&msg).map_err(|e| e.to_string())?);
            stdin.write_all(line.as_bytes()).map_err(|e| e.to_string())?;
            stdin.flush().map_err(|e| e.to_string())
        };

        send(
            &mut stdin,
            json!({
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {
                    "protocolVersion": 1,
                    "clientCapabilities": {
                        "fs": { "readTextFile": true, "writeTextFile": true },
                        "terminal": true
                    }
                }
            }),
        )?;

        let mut session_id = "default".to_string();
        let mut line = String::new();
        loop {
            line.clear();
            let n = reader.read_line(&mut line).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            if let Ok(val) = serde_json::from_str::<Value>(line.trim()) {
                if val.get("id").and_then(|v| v.as_i64()) == Some(1) {
                    if let Some(err) = val.get("error") {
                        let _ = child.kill();
                        return Err(format!("ACP initialize error: {}", err));
                    }
                    emit_stream(&app, &request_id, "status", "ACP initialized", None, start.elapsed().as_millis());
                    break;
                }
            }
        }

        send(
            &mut stdin,
            json!({
                "jsonrpc": "2.0",
                "id": 2,
                "method": "session/new",
                "params": { "cwd": cwd, "mcpServers": [] }
            }),
        )?;

        loop {
            line.clear();
            let n = reader.read_line(&mut line).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            if let Ok(val) = serde_json::from_str::<Value>(line.trim()) {
                if val.get("id").and_then(|v| v.as_i64()) == Some(2) {
                    if let Some(sid) = val["result"]["sessionId"].as_str() {
                        session_id = sid.to_string();
                    }
                    emit_stream(&app, &request_id, "status", format!("ACP session created: {}", session_id), None, start.elapsed().as_millis());
                    break;
                }
            }
        }

        send(
            &mut stdin,
            json!({
                "jsonrpc": "2.0",
                "id": 3,
                "method": "session/prompt",
                "params": {
                    "sessionId": session_id,
                    "prompt": [{ "type": "text", "text": prompt }]
                }
            }),
        )?;

        let mut collected = String::new();
        loop {
            line.clear();
            let n = reader.read_line(&mut line).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            let Ok(val) = serde_json::from_str::<Value>(line.trim()) else {
                continue;
            };
            if val.get("method").and_then(|m| m.as_str()) == Some("session/update") {
                let upd = &val["params"]["update"];
                let utype = upd["sessionUpdate"].as_str().unwrap_or("");
                if utype.contains("thought") || utype.contains("thinking") {
                    if let Some(t) = upd["content"]["text"].as_str().or_else(|| upd["text"].as_str()) {
                        emit_stream(&app, &request_id, "thinking", t, None, start.elapsed().as_millis());
                    }
                } else if utype.contains("tool_call_update") || utype.contains("tool_result") {
                    let tname = upd["title"].as_str().or_else(|| upd["toolName"].as_str()).map(|s| s.to_string());
                    let status = upd["status"].as_str().unwrap_or("updated");
                    emit_stream(&app, &request_id, "tool_result", status, tname, start.elapsed().as_millis());
                } else if utype.contains("tool_call") {
                    let tname = upd["title"].as_str().or_else(|| upd["toolName"].as_str()).map(|s| s.to_string());
                    let info = upd["kind"].as_str().unwrap_or("running");
                    emit_stream(&app, &request_id, "tool_call", info, tname, start.elapsed().as_millis());
                } else if let Some(text) = upd["content"]["text"].as_str().or_else(|| upd["text"].as_str()) {
                    collected.push_str(text);
                    emit_stream(&app, &request_id, "text", text, None, start.elapsed().as_millis());
                }
            }
            if val.get("id").and_then(|v| v.as_i64()) == Some(3) {
                if let Some(err) = val.get("error") {
                    let _ = child.kill();
                    return Err(format!("ACP prompt error: {}", err));
                }
                if collected.is_empty() {
                    if let Some(text) = val["result"]["text"].as_str() {
                        collected.push_str(text);
                        emit_stream(&app, &request_id, "text", text, None, start.elapsed().as_millis());
                    }
                }
                break;
            }
        }

        let _ = child.kill();
        if collected.trim().is_empty() {
            Ok("ACP agent completed with no text output.".to_string())
        } else {
            Ok(collected)
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
