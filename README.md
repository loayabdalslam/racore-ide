<div align="center">

# ⚡ Racore++

**A Cursor-inspired AI-first code editor built with Rust, Tauri v2, React 18, and Monaco Editor.**

Unify **API models**, **Local LLMs (Ollama / LM Studio)**, **CLI Coding Agents** (`claude`, `codex`, `gemini`, `aider`), and **ACP (Agent Client Protocol)** servers inside one blazing-fast native desktop IDE.

![Rust](https://img.shields.io/badge/Rust-1.98+-DEA584?style=flat-square&logo=rust&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/License-Private-8B5CF6?style=flat-square)

</div>

---

## ✨ Features

- **Cursor Dark Modern UI + 6 System Design Themes**
  - Switch live between `Cursor Dark Modern`, `Cursor Midnight OLED`, `Tokyo Night`, `Catppuccin Mocha`, `GitHub Dark Default`, and `Cursor Light Minimal` — synced with both CSS variables and Monaco Editor.
  - Custom frameless titlebar, Activity Bar, File Explorer with real vector icons, Tabbed Monaco Editor, Breadcrumbs, Integrated PowerShell Terminal, Status Bar, and Right AI Composer Pane.

- **Multi-Backend AI Composer & Inline Edit (`Ctrl+K`)**
  - **API**: OpenAI-compatible (`/chat/completions`) and Anthropic Messages API (`/messages`).
  - **Local**: Ollama / LM Studio with one-click model detection (`/api/tags`).
  - **CLI Agents**: Auto-detects and runs `claude`, `codex`, `gemini`, and `aider` on PATH.
  - **ACP (Agent Client Protocol)**: Runs ACP scripts directly over stdio JSON-RPC 2.0 (`initialize` → `session/new` → `session/prompt`) with one-click presets for **Claude Code ACP**, **Codex ACP**, **Goose ACP**, and **Antigravity ACP**.
  - **Live ACP & Network Tester**: Measures handshake latency (ms), protocol version, agent info, and capabilities inside Settings.

- **System-Wide Local Agentic AI Session Importer**
  - Automatically scans local sessions from **Claude Code**, **Codex CLI**, **Antigravity / Gemini**, **Goose**, and **Racore++** native sessions.
  - Load any session into Composer, continue it with any backend, and save edits back into `~/.racore-ide/sessions/`.

- **Real-Time File Watching & Live Follow Mode**
  - Watches workspace files for creations and modifications in real time.
  - Highlights recently written files in the Explorer, auto-reloads clean open tabs, and optionally switches focus automatically (**Live Follow ON/OFF** toggle in the status bar).

- **Workspace Permissions & Security**
  - Interactive permission prompts before running shell commands, spawning ACP agent scripts, or installing skills.
  - Supports **Allow Once**, **Always Allow in Workspace**, and **Deny**, with Trusted Workspace management in Settings.

- **Skills Marketplace Portal**
  - Scans local skill libraries (`~/.agents/skills`, `~/.gemini/config/skills`, `~/.claude/skills`, `<workspace>/.agents/skills`).
  - Search and install any skill into the active project's `.agents/skills/` folder in one click.

- **GitHub Releases Auto-Updater**
  - Checks `https://api.github.com/repos/<owner>/<repo>/releases/latest` directly from Rust, compares semantic versions, and previews release notes and download links.

---

## 🏗 Architecture

```text
racore++/
├── src/                        # React 18 + TypeScript + Zustand frontend
│   ├── components/             # TitleBar, ActivityBar, Sidebar, EditorArea, BottomPanel, AiPane, Modals
│   ├── lib/                    # Tauri IPC wrappers, theme engine, real SVG icons, Monaco Cursor theme
│   ├── store/                  # Centralized Zustand IDE state
│   ├── styles/                 # Design tokens & layout styles
│   └── types/                  # Shared TypeScript interfaces
└── src-tauri/                  # Rust + Tauri v2 native backend
    └── src/
        ├── ai/                 # Unified AI router: api_client, cli_agent, acp_client (+ ACP test)
        ├── fs_ops.rs           # Workspace tree, CRUD, .gitignore-aware fuzzy list & search
        ├── git_ops.rs          # Git branch, status, diff
        ├── sessions.rs         # Local AI session scanner & JSON/JSONL loader/saver
        ├── skills.rs           # Skills marketplace scanner & project installer
        ├── terminal.rs         # PowerShell / shell command execution
        ├── updater.rs          # GitHub Releases updater
        └── watcher.rs          # Real-time workspace file change polling
```

---

## 🚀 Getting Started

### Prerequisites
- [Rust](https://rustup.rs/) (stable toolchain)
- [Node.js](https://nodejs.org/) 20+
- [Tauri v2 Windows prerequisites](https://v2.tauri.app/start/prerequisites/) (WebView2 + MSVC Build Tools)

### Run in Development
```powershell
npm install
npm run tauri dev
```

### Build Frontend Only
```powershell
npm run build
```

### Check Rust Backend
```powershell
cd src-tauri
cargo check
```

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+P` | Quick Open files |
| `Ctrl+Shift+P` | Command Palette |
| `Ctrl+S` | Save active file |
| `Ctrl+K` | Inline AI Edit |
| `Ctrl+L` | Toggle AI Composer pane |
| `Ctrl+B` | Toggle left sidebar |
| `` Ctrl+` `` | Toggle integrated terminal |
| `Ctrl+Shift+F` | Search in workspace |
| `Ctrl+Shift+E` | Focus Explorer |
| `Ctrl+,` | Open Settings (AI, ACP Test, Themes, Permissions, Updater) |

---

## 🔐 Configuration Storage

- AI backends & API keys: `~/.racore-ide/ai_config.json`
- Saved / continued sessions: `~/.racore-ide/sessions/*.json`
- Themes, GitHub repo slug, & permission policies: persisted locally in app storage.

---

<div align="center">
Built with ❤️ using Rust, Tauri v2, and React.
</div>
