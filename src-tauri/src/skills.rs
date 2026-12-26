use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkillItem {
    pub id: String,
    pub name: String,
    pub description: String,
    pub source: String,
    pub path: String,
    pub installed_in_project: bool,
    pub content_preview: String,
}

fn parse_frontmatter(raw: &str) -> (Option<String>, Option<String>) {
    let mut name = None;
    let mut desc = None;
    if let Some(stripped) = raw.strip_prefix("---") {
        if let Some(end) = stripped.find("---") {
            for line in stripped[..end].lines() {
                if let Some(val) = line.strip_prefix("name:") {
                    name = Some(val.trim().trim_matches('"').to_string());
                } else if let Some(val) = line.strip_prefix("description:") {
                    desc = Some(val.trim().trim_matches('"').to_string());
                }
            }
        }
    }
    (name, desc)
}

fn scan_skills_dir(dir: &Path, source: &str, project_skills_dir: &Path) -> Vec<SkillItem> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut items = Vec::new();
    for entry in entries.flatten() {
        let p = entry.path();
        if !p.is_dir() {
            continue;
        }
        let skill_md = p.join("SKILL.md");
        if !skill_md.exists() {
            continue;
        }
        let folder_name = p.file_name().and_then(|s| s.to_str()).unwrap_or("skill").to_string();
        let raw = fs::read_to_string(&skill_md).unwrap_or_default();
        let (fm_name, fm_desc) = parse_frontmatter(&raw);
        let name = fm_name.unwrap_or_else(|| folder_name.clone());
        let description = fm_desc.unwrap_or_else(|| "Agent skill module".to_string());
        let installed = project_skills_dir.join(&folder_name).join("SKILL.md").exists();
        items.push(SkillItem {
            id: format!("{}-{}", source, folder_name),
            name,
            description,
            source: source.to_string(),
            path: p.to_string_lossy().to_string(),
            installed_in_project: installed,
            content_preview: raw.chars().take(600).collect(),
        });
    }
    items
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let ty = entry.file_type()?;
        let target = dst.join(entry.file_name());
        if ty.is_dir() {
            copy_dir_recursive(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn list_available_skills(workspace_root: String) -> Vec<SkillItem> {
    let h = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    let project_skills = Path::new(&workspace_root).join(".agents").join("skills");

    let mut all = Vec::new();
    let mut seen_names = std::collections::HashSet::new();

    let sources = [
        (project_skills.clone(), "project"),
        (h.join(".agents").join("skills"), "global"),
        (h.join(".gemini").join("config").join("skills"), "antigravity"),
        (h.join(".claude").join("skills"), "claude"),
    ];

    for (dir, label) in sources {
        for item in scan_skills_dir(&dir, label, &project_skills) {
            let key = item.name.to_lowercase();
            if seen_names.insert(key) {
                all.push(item);
            }
        }
    }

    all.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    all
}

#[tauri::command]
pub fn install_skill_to_project(skill_path: String, workspace_root: String) -> Result<String, String> {
    let src = Path::new(&skill_path);
    if !src.exists() {
        return Err(format!("Skill source not found: {}", skill_path));
    }
    let folder_name = src
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or_else(|| "Invalid skill folder name".to_string())?;
    let dst = Path::new(&workspace_root)
        .join(".agents")
        .join("skills")
        .join(folder_name);
    copy_dir_recursive(src, &dst).map_err(|e| format!("Failed to install skill: {}", e))?;
    Ok(dst.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_custom_skill(
    workspace_root: String,
    name: String,
    description: String,
    instructions: String,
) -> Result<String, String> {
    let slug: String = name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { '-' })
        .collect();
    let slug = slug.trim_matches('-').to_string();
    if slug.is_empty() {
        return Err("Skill name cannot be empty".to_string());
    }
    let dst = Path::new(&workspace_root).join(".agents").join("skills").join(&slug);
    fs::create_dir_all(&dst).map_err(|e| e.to_string())?;
    let content = format!(
        "---\nname: {}\ndescription: {}\n---\n\n{}\n",
        slug, description, instructions
    );
    let skill_md = dst.join("SKILL.md");
    fs::write(&skill_md, content).map_err(|e| e.to_string())?;
    Ok(skill_md.to_string_lossy().to_string())
}
