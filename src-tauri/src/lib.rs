mod ai;
mod canvas;
mod fs_ops;
mod git_ops;
mod gorkbot;
mod sessions;
mod skills;
mod terminal;
mod updater;
mod watcher;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            fs_ops::read_workspace_tree,
            fs_ops::list_dir_children,
            fs_ops::read_file_text,
            fs_ops::write_file_text,
            fs_ops::create_file_entry,
            fs_ops::delete_file_entry,
            fs_ops::rename_file_entry,
            fs_ops::list_workspace_files,
            fs_ops::search_in_workspace,
            fs_ops::get_current_dir,
            fs_ops::read_file_base64,
            fs_ops::get_file_size,
            git_ops::get_git_summary,
            git_ops::get_git_diff,
            git_ops::git_stage_file,
            git_ops::git_unstage_file,
            git_ops::git_stage_all,
            git_ops::git_unstage_all,
            git_ops::git_discard_file,
            git_ops::git_commit,
            git_ops::git_sync,
            canvas::analyze_repo_canvas,
            canvas::analyze_folder_canvas,
            terminal::run_terminal_command,
            ai::load_ai_config,
            ai::save_ai_config,
            ai::detect_cli_agents,
            ai::fetch_local_models,
            ai::test_acp_connection,
            ai::reset_acp_session,
            ai::send_ai_prompt,
            sessions::scan_local_sessions,
            sessions::load_local_session,
            sessions::save_racore_session,
            sessions::delete_racore_session,
            skills::list_available_skills,
            skills::install_skill_to_project,
            skills::create_custom_skill,
            updater::check_github_update,
            watcher::poll_workspace_changes,
            gorkbot::load_gorkbot_files,
            gorkbot::save_gorkbot_file,
            gorkbot::append_gorkbot_log,
            gorkbot::run_gorkbot_heartbeat,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Racore++ IDE");
}
