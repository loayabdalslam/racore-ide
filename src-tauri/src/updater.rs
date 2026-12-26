use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_url: String,
    pub release_notes: String,
    pub published_at: String,
}

fn parse_semver(v: &str) -> (u64, u64, u64) {
    let clean = v.trim().trim_start_matches('v').trim_start_matches('V');
    let mut parts = clean.split('.').map(|p| p.parse::<u64>().unwrap_or(0));
    (
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
    )
}

#[tauri::command]
pub async fn check_github_update(repo: String) -> Result<UpdateCheckResult, String> {
    let current = env!("CARGO_PKG_VERSION").to_string();
    let clean_repo = repo.trim().trim_matches('/');
    if !clean_repo.contains('/') {
        return Err("Repository must be in 'owner/repo' format".to_string());
    }

    let url = format!("https://api.github.com/repos/{}/releases/latest", clean_repo);
    let client = reqwest::Client::new();
    let resp = client
        .get(&url)
        .header("User-Agent", "Racore-IDE-Updater/0.1")
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("Failed to reach GitHub API: {}", e))?;

    if resp.status().as_u16() == 404 {
        return Ok(UpdateCheckResult {
            current_version: current.clone(),
            latest_version: current,
            update_available: false,
            release_url: format!("https://github.com/{}/releases", clean_repo),
            release_notes: "No published releases found yet on GitHub.".to_string(),
            published_at: String::new(),
        });
    }

    let status = resp.status();
    let body = resp.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("GitHub API HTTP {}: {}", status, body));
    }

    let val: Value = serde_json::from_str(&body).map_err(|e| e.to_string())?;
    let latest = val["tag_name"].as_str().unwrap_or(&current).to_string();
    let release_url = val["html_url"]
        .as_str()
        .unwrap_or("")
        .to_string();
    let release_notes = val["body"]
        .as_str()
        .unwrap_or("No release notes provided.")
        .chars()
        .take(1500)
        .collect::<String>();
    let published_at = val["published_at"].as_str().unwrap_or("").to_string();

    let update_available = parse_semver(&latest) > parse_semver(&current);

    Ok(UpdateCheckResult {
        current_version: current,
        latest_version: latest,
        update_available,
        release_url,
        release_notes,
        published_at,
    })
}
