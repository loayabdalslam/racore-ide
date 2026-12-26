<div align="center">

# ⚡ Racore++

**A Cursor-inspired, AI-first desktop IDE built with Rust, Tauri v2, React 18, and Monaco Editor.**

Unify **API models**, **Local LLMs (Ollama / LM Studio)**, **CLI Coding Agents** (`claude`, `codex`, `gemini`, `aider`), and **persistent ACP (Agent Client Protocol)** servers inside one fast native IDE with **3 seamless modes**: **`IDE`** · **`ROLX`** · **`Canvas`**.

<p align="center">
  <img src="https://img.shields.io/badge/Rust-1.98+-DEA584?style=for-the-badge&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=for-the-badge&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Monaco-Editor-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Monaco" />
</p>

<p align="center">
  <a href="#-screenshots">Screenshots</a> •
  <a href="#-key-features">Features</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-keyboard-shortcuts">Shortcuts</a>
</p>

</div>

---

## 📸 Screenshots

> *Visual preview mockups of Racore++'s three core modes (`IDE`, `ROLX`, and `System Canvas`).*

### 1. IDE Mode — Cursor Dark Modern Workbench
Tabbed Monaco editor, real vector file icons, VS Code/Cursor-style Git panel, Dual-Mode Terminal (`Command` / `Agentic`), and real-time streaming AI Composer.

![Racore++ IDE Mode](docs/screenshots/ide-mode.jpg)

### 2. ROLX Mode — Focused Chat + Live Browser Preview
Pinned projects, collapsible grouped sessions (`Project` / `AI` / `Time` / `Name`), inline rename, official AI provider icons, dynamic model switcher, Thinking Level control, rich RTL-aware Markdown rendering, and a built-in split-pane live browser preview.

![Racore++ ROLX Mode](docs/screenshots/rolx-mode.jpg)

### 3. System Architecture Canvas — Visual Peer Review
Interactive pannable/zoomable repository graph with labeled dependency edges, drill-down Folder Canvas (files & functions), test-case indicators, Git evolution timeline, and per-node peer review status.

![Racore++ System Canvas Mode](docs/screenshots/canvas-mode.jpg)

---

## ✨ Key Features

### 🖥️ Three Seamless Modes (`Ctrl+Shift+M`)
- **IDE Mode:** Full Cursor Dark Modern workbench (Activity Bar, Explorer, Search, Source Control, AI Agents, Skills Marketplace, Tabbed Monaco Editor, Bottom Terminal, Right AI Composer).
- **ROLX Mode:** Focused thread-based AI workspace with **Pinned Projects**, collapsible session groups (`Project`, `AI`, `Time`, `Name`), sorting (`Newest`, `A–Z`, `Most Msgs`), inline rename, and a built-in **Live Browser Preview** split pane.
- **Canvas Mode:** Converts any repository into an interactive architecture diagram with clickable node popups (`Responsibility`, `Depends On`, `Used By`, `Key Symbols`, `Test Cases`, `Git Evolution`) and **drill-down Folder Canvas** for file- and function-level peer review.

### 🤖 Unified Multi-Backend AI + Real-Time Streaming
- **API Providers:** OpenAI-compatible (`/chat/completions`) and Anthropic Messages API (`/messages`) with SSE streaming.
- **Local AI:** Ollama / LM Studio with one-click live model discovery.
- **CLI Agents:** Auto-detects and streams stdout live from `claude`, `codex`, `gemini`, and `aider`.
- **Persistent ACP (Agent Client Protocol):** Maintains a **reusable ACP session pool** per conversation (`initialize` → `session/new` once → `session/prompt` across turns) with a live **Test ACP Connection** handshake & latency diagnostic tool.
- **Dynamic Model Fetching:** Live model picker dropdown + refresh button for every provider (`API`, `Local`, `CLI`, `ACP`).
- **Thinking Level Control:** Per-provider reasoning selector (`Off`, `Low`, `Medium`, `High`, `XHigh`).
- **Live Stream Details:** Real-time status bar, collapsible `Thinking / Reasoning` block, and `Tool Call` / `Tool Result` timeline with elapsed milliseconds.
- **Per-AI Usage Tracking:** Tracks requests, input/output/total tokens per provider in **Settings → Usage** and the bottom Status Bar.
- **14 Bundled Official Provider Icons (Offline SVGs):**

<p align="left">
  <img src="public/icons/providers/openai.svg" width="22" alt="OpenAI" title="OpenAI" />&nbsp;&nbsp;
  <img src="public/icons/providers/anthropic.svg" width="22" alt="Anthropic" title="Anthropic" />&nbsp;&nbsp;
  <img src="public/icons/providers/claude.svg" width="22" alt="Claude" title="Claude" />&nbsp;&nbsp;
  <img src="public/icons/providers/codex.svg" width="22" alt="Codex" title="Codex" />&nbsp;&nbsp;
  <img src="public/icons/providers/gemini.svg" width="22" alt="Gemini" title="Gemini" />&nbsp;&nbsp;
  <img src="public/icons/providers/ollama.svg" width="22" alt="Ollama" title="Ollama" />&nbsp;&nbsp;
  <img src="public/icons/providers/openrouter.svg" width="22" alt="OpenRouter" title="OpenRouter" />&nbsp;&nbsp;
  <img src="public/icons/providers/deepseek.svg" width="22" alt="DeepSeek" title="DeepSeek" />&nbsp;&nbsp;
  <img src="public/icons/providers/mistral.svg" width="22" alt="Mistral" title="Mistral" />&nbsp;&nbsp;
  <img src="public/icons/providers/meta.svg" width="22" alt="Meta" title="Meta" />&nbsp;&nbsp;
  <img src="public/icons/providers/groq.svg" width="22" alt="Groq" title="Groq" />&nbsp;&nbsp;
  <img src="public/icons/providers/xai.svg" width="22" alt="xAI" title="xAI" />&nbsp;&nbsp;
  <img src="public/icons/providers/goose.svg" width="22" alt="Goose" title="Goose" />&nbsp;&nbsp;
  <img src="public/icons/providers/cursor.svg" width="22" alt="Cursor" title="Cursor" />
</p>

### ⌨️ Dual-Mode Terminal (`Command` | `Agentic`)
- **Command Mode:** Direct execution with arrow-key history and **8 shell types**: `PowerShell`, `PowerShell 7 (pwsh)`, `CMD`, `Git Bash`, `WSL Bash`, `Node REPL`, `Python`, and `sh`.
- **Agentic Mode:** Describe any goal in natural language (Arabic or English) → AI proposes an editable shell command → run with permission guard.
- **Auto Error Diagnosis:** Failed commands show an **`Explain Error`** button to send diagnostics straight to AI Composer.

### 📂 Universal File Previewer & Real-Time Live Follow
- Built-in previews for **Images** (with Zoom), **SVG**, **Video**, **Audio**, **PDF**, **Markdown**, **HTML**, and **Binary files**.
- Background workspace file watcher highlights recently written files, auto-reloads clean open tabs, and optionally switches focus automatically (**`Live Follow ON/OFF`**).

### 🔀 VS Code / Cursor-Style Git Panel
- Branch header with **Pull / Push / Refresh**
- Commit message box with **`Commit`** (`Ctrl+Enter`)
- **Staged Changes** (`-` Unstage / Unstage All) & **Changes** (`+` Stage / Stage All, Discard, Inline Diff Viewer)
- **Git Graph** recent commits tree

### 🎨 Themes, Languages (`LTR` / `RTL`), Skills & Security
- **6 System Design Themes:** `Cursor Dark Modern`, `Cursor Midnight OLED`, `Tokyo Night`, `Catppuccin Mocha`, `GitHub Dark Default`, and `Cursor Light Minimal` (with fully themed custom `<ThemedSelect />` dropdowns and live monochrome icon inversion).
- **6 Languages with Automatic `LTR` / `RTL` Direction:** `English`, `العربية (RTL)`, `Español`, `Français`, `Deutsch`, `中文`.
- **Rich RTL-Aware Markdown Renderer:** Headings, lists, blockquotes, links, inline code, and syntax-ready code blocks with **Copy** & **Apply**.
- **Skills Marketplace Portal:** Browse local skill libraries (`~/.agents/skills`, `~/.gemini/config/skills`, `~/.claude/skills`) and install into any project's `.agents/skills/` in one click.
- **Workspace Permissions & Trust:** Prompts before shell commands, ACP script spawning, or skill installs (`Allow Once`, `Always Allow in Workspace`, `Deny`).
- **GitHub Releases Auto-Updater:** Checks `releases/latest` via GitHub API and compares semver.

---

## 🏗 Architecture

```mermaid
flowchart LR
  UI["React 18 + TypeScript\n(IDE · ROLX · Canvas)"] --> Store["Zustand Store\n(useIdeStore.ts)"]
  Store --> IPC["Tauri v2 IPC Bridge\n(src/lib/tauri.ts)"]
  IPC --> FS["fs_ops.rs & watcher.rs\n(Tree, Search, Base64, Live Watch)"]
  IPC --> Git["git_ops.rs & canvas.rs\n(Stage, Commit, Graph, Repo Map)"]
  IPC --> Term["terminal.rs\n(8 Shells + Agentic)"]
  IPC --> AI["ai/ Unified Router\n(API · Local · CLI · Persistent ACP)"]
  AI -. "ai-stream-event\n(text · thinking · tools)" .-> UI
```

---

## 🚀 Getting Started

### Prerequisites
- [Rust](https://rustup.rs/) (stable toolchain)
- [Node.js](https://nodejs.org/) 20+
- [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/) (WebView2 + MSVC Build Tools on Windows)

### Development
```powershell
npm install
npm run tauri dev
```

### Verification Commands
```powershell
npm run build
cd src-tauri && cargo check
```

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+Shift+M` | Cycle Mode (`IDE` → `ROLX` → `Canvas`) |
| `Ctrl+P` | Quick Open files |
| `Ctrl+Shift+P` | Command Palette |
| `Ctrl+S` | Save active file |
| `Ctrl+K` | Inline AI Edit |
| `Ctrl+L` | Toggle AI Composer pane |
| `Ctrl+B` | Toggle left sidebar |
| `` Ctrl+` `` | Toggle Dual-Mode Terminal |
| `Ctrl+Shift+F` | Search in workspace |
| `Ctrl+Shift+E` | Focus Explorer |
| `Ctrl+,` | Open Settings (AI, Usage, ACP Test, Themes, Languages, Permissions, Updater) |

---

## 🔐 Local Configuration Paths

- **AI Backends & API Keys:** `~/.racore-ide/ai_config.json`
- **Saved ROLX / IDE Sessions:** `~/.racore-ide/sessions/*.json`
- **Themes, Language, Pinned Projects, Usage & Permissions:** persisted locally in `localStorage`.

---

<div align="center">

Built with ❤️ using **Rust**, **Tauri v2**, **React 18**, and **Monaco Editor**.

</div>
