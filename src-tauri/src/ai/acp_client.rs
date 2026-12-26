use crate::ai::emit_stream;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::{Mutex, OnceLock};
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

struct PersistentAcp {
    child: Child,
    stdin: ChildStdin,
    reader: BufReader<ChildStdout>,
    session_id: String,
    next_id: i64,
}

fn acp_pool() -> &'static Mutex<HashMap<String, PersistentAcp>> {
    static POOL: OnceLock<Mutex<HashMap<String, PersistentAcp>>> = OnceLock::new();
    POOL.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn reset_acp_session(session_key: Option<String>) {
    let mut guard = match acp_pool().lock() {
        Ok(g) => g,
        Err(e) => e.into_inner(),
    };
    if let Some(key) = session_key {
        if let Some(mut sess) = guard.remove(&key) {
            let _ = sess.child.kill();
        }
    } else {
        for (_, mut sess) in guard.drain() {
            let _ = sess.child.kill();
        }
    }
}

fn send_json(stdin: &mut ChildStdin, msg: Value) -> Result<(), String> {
    let line = format!("{}\n", serde_json::to_string(&msg).map_err(|e| e.to_string())?);
    stdin.write_all(line.as_bytes()).map_err(|e| e.to_string())?;
    stdin.flush().map_err(|e| e.to_string())
}

fn spawn_persistent_acp(
    app: &AppHandle,
    request_id: &str,
    command: &str,
    args: &[String],
    cwd: &str,
    start: Instant,
) -> Result<PersistentAcp, String> {
    emit_stream(
        app,
        request_id,
        "status",
        format!("Starting persistent ACP session: {} {}", command, args.join(" ")),
        Some(command.to_string()),
        start.elapsed().as_millis(),
    );

    let mut child = Command::new(command)
        .args(args)
        .current_dir(cwd)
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

    // 1. initialize
    send_json(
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
                emit_stream(app, request_id, "status", "ACP initialized (reusable)", None, start.elapsed().as_millis());
                break;
            }
        }
    }

    // 2. session/new (only ONCE per conversation!)
    send_json(
        &mut stdin,
        json!({
            "jsonrpc": "2.0",
            "id": 2,
            "method": "session/new",
            "params": { "cwd": cwd, "mcpServers": [] }
        }),
    )?;

    let mut session_id = "default".to_string();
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
                emit_stream(
                    app,
                    request_id,
                    "status",
                    format!("ACP session ready: {}", session_id),
                    None,
                    start.elapsed().as_millis(),
                );
                break;
            }
        }
    }

    Ok(PersistentAcp {
        child,
        stdin,
        reader,
        session_id,
        next_id: 3,
    })
}

/// Tests an ACP (Agent Client Protocol) script/server or HTTP endpoint live from inside Racore++.
pub async fn test_acp_connection(
    command: String,
    args: Vec<String>,
    cwd: String,
) -> Result<AcpTestResult, String> {
    tokio::task::spawn_blocking(move || {
        let start = Instant::now();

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

/// Runs an ACP prompt while reusing the same persistent ACP process and session_id
/// across turns for the same `session_key` so full conversation state is preserved.
pub async fn run_acp_prompt_stream(
    app: AppHandle,
    request_id: String,
    session_key: String,
    command: String,
    args: Vec<String>,
    cwd: String,
    prompt: String,
    start: Instant,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        // Take existing session out of pool if alive
        let existing = {
            let mut guard = acp_pool().lock().unwrap_or_else(|e| e.into_inner());
            guard.remove(&session_key)
        };

        let mut sess = match existing {
            Some(mut s) => {
                if matches!(s.child.try_wait(), Ok(None)) {
                    emit_stream(
                        &app,
                        &request_id,
                        "status",
                        format!("Reusing ACP session: {}", s.session_id),
                        Some(command.clone()),
                        start.elapsed().as_millis(),
                    );
                    s
                } else {
                    let _ = s.child.kill();
                    spawn_persistent_acp(&app, &request_id, &command, &args, &cwd, start)?
                }
            }
            None => spawn_persistent_acp(&app, &request_id, &command, &args, &cwd, start)?,
        };

        let msg_id = sess.next_id;
        sess.next_id += 1;

        if let Err(e) = send_json(
            &mut sess.stdin,
            json!({
                "jsonrpc": "2.0",
                "id": msg_id,
                "method": "session/prompt",
                "params": {
                    "sessionId": sess.session_id,
                    "prompt": [{ "type": "text", "text": prompt }]
                }
            }),
        ) {
            let _ = sess.child.kill();
            return Err(format!("ACP write failed (session dropped): {}", e));
        }

        let mut collected = String::new();
        let mut line = String::new();
        let mut failed: Option<String> = None;

        loop {
            line.clear();
            let n = sess.reader.read_line(&mut line).map_err(|e| e.to_string())?;
            if n == 0 {
                failed = Some("ACP process closed stdout unexpectedly.".to_string());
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
            if val.get("id").and_then(|v| v.as_i64()) == Some(msg_id) {
                if let Some(err) = val.get("error") {
                    failed = Some(format!("ACP prompt error: {}", err));
                } else if collected.is_empty() {
                    if let Some(text) = val["result"]["text"].as_str() {
                        collected.push_str(text);
                        emit_stream(&app, &request_id, "text", text, None, start.elapsed().as_millis());
                    }
                }
                break;
            }
        }

        // Keep session alive in pool for the next turn!
        if failed.is_none() && matches!(sess.child.try_wait(), Ok(None)) {
            let mut guard = acp_pool().lock().unwrap_or_else(|e| e.into_inner());
            guard.insert(session_key, sess);
        } else {
            let _ = sess.child.kill();
        }

        if let Some(err) = failed {
            return Err(err);
        }

        if collected.trim().is_empty() {
            Ok("ACP agent completed with no text output.".to_string())
        } else {
            Ok(collected)
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
