<div align="center">

<img src="resources/icon.png" width="88" height="88" alt="Vector Notes Icon" />

# Vector Notes

**A modern, local-first Apple Notes alternative for Windows — built for speed, zero data loss, and effortless cloud sync.**

[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-B87D18?style=for-the-badge&logo=windows)](https://github.com/SkyTripathy/vector-notes/releases)
[![Version](https://img.shields.io/badge/Release-v2.1.0-D69B36?style=for-the-badge)](https://github.com/SkyTripathy/vector-notes/releases/tag/v2.1.0)
[![Encryption](https://img.shields.io/badge/Encryption-AES--256--GCM-10b981?style=for-the-badge)](https://github.com/SkyTripathy/vector-notes)
[![License](https://img.shields.io/badge/License-MIT-slate?style=for-the-badge)](LICENSE)

[**Download v2.1.0 Installer (`Vector-Notes-Setup.exe`)**](https://github.com/SkyTripathy/vector-notes/releases/download/v2.1.0/Vector-Notes-Setup.exe) · [**All Releases**](https://github.com/SkyTripathy/vector-notes/releases)

</div>

---

## ✨ About Vector Notes

**Vector Notes** brings a fresh, minimalist editorial writing workspace to Windows — combining the simplicity and speed of Apple Notes with modern block editing, automatic recovery backups, and flexible cloud sync.

Your notes stay stored locally on your machine first (`%APPDATA%\Vector Notes`) so the app opens instantaneously and works 100% offline. Whenever you want sync across computers, connect **OneDrive / Google Drive / Dropbox** or your **GitHub Cloud (Secret Gist)** in seconds.

---

## 🚀 Key Features

### 🎨 Calm Apple-Notes Editorial Workspace (Warm Paper & Soft Graphite)
- **Eye-Friendly Palette**: Soothing Warm Paper (`#FAF9F6`) Light mode and Soft Graphite (`#1C1C1E`) Dark mode — tuned to eliminate halation and eye fatigue during long writing sessions, paired with crisp **Inter** & **JetBrains Mono** fonts.
- **Uncluttered Organization**: Drag notes straight onto any folder or **Quick Notes**, organize nested subfolders, filter via the compact `#tag` pill cloud, or collapse panes (`Ctrl+\`, `Ctrl+Shift+L`, Focus Mode `Ctrl+Shift+F`).
- **List & Gallery Views**: Switch between a clean note feed and visual thumbnail Gallery cards.
- **One-Click GitHub Auto-Updater**: Built-in **Check for Updates** under **Preferences → About** (plus automatic startup release check) downloads and installs new releases straight from GitHub.

### ⚡ Fast Writing & Rich Media
- **Slash Command Menu (`/`)**: Type `/` on any line to insert headings, checklists, bullet/numbered lists, tables, quotes, code blocks, images, or link cards without touching the mouse.
- **Floating Selection Pill**: Highlight any text for instant **Title, Heading, Bold, Italic, Underline, Highlight, Code, or Link** formatting.
- **Spotlight Command Palette (`Ctrl+K`)**: Jump to any note, folder, `#tag`, theme, or sync command in milliseconds.
- **Resizable Images**: Paste screenshots directly (`Ctrl+V`); drag edge/corner handles or click presets (`25% / 50% / 75% / 100%`) with left/center/right alignment. Images are stored cleanly in `%APPDATA%\Vector Notes\media\` to keep the database fast.
- **YouTube & Link Preview Cards**: Pasting a YouTube link or URL creates a clean card with fetched title, description, thumbnail, and inline video preview.

### 🛡️ Zero-Data-Loss Reliability & Recovery
- **Atomic Serialized Saves**: Every save uses queued atomic temp-file writes with automatic `.bak` rotation — preventing file corruption on rapid edits or crashes.
- **Automatic Local Snapshots**: Up to **30 timestamped snapshots** are saved automatically in `%APPDATA%\Vector Notes\backups\`. Restore any earlier version in 1 click under **Preferences → Backups & Recovery**.
- **Undo Delete & Trash Protection**: Soft-deleted notes move to **Recently Deleted** with an instant **Undo** toast; permanent deletions require confirmation.

### ☁️ Easy Cloud Sync (100% Under Your Control)
Choose whichever method fits you best in **Preferences → Cloud Sync**:
1. **Cloud Folder Sync (OneDrive / Google Drive Desktop / Dropbox)**: Select any cloud-synced folder on your PC. Vector Notes merges notes across devices by timestamp (`updatedAt`) and syncs attachments automatically.
2. **GitHub Cloud (Secret Gist)**: Click **Open GitHub** in Settings to generate a `gist`-scoped token and sync notes privately to a Secret Gist on your own GitHub account with built-in revision history.

### 🔐 Client-Side Encryption & Apple Notes Export
- **AES-256-GCM Password Lock**: Lock sensitive notes with PBKDF2 + AES-256-GCM encryption directly on your device.
- **Export for Apple Notes (Mac)**: Export your folder tree as clean `.md` Markdown ready for *Apple Notes → File → Import to Notes...* on macOS.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` | Open Spotlight Command Palette |
| `Ctrl + N` | Create a New Note |
| `Ctrl + S` | Force Save & Sync to Cloud |
| `/` | Open Slash Block Menu in Editor |
| `Ctrl + \` | Collapse / Show Folders Sidebar |
| `Ctrl + Shift + L` | Collapse / Show Notes List |
| `Ctrl + Shift + F` | Toggle Focus Mode (`Esc` to exit) |
| `Ctrl + Shift + 9` | Toggle Checklist |
| `Ctrl + B` / `I` / `U` | Bold / Italic / Underline |

---

## 📥 Download & Installation

### Option 1: Standalone Windows Installer (Recommended)
1. Download **[`Vector-Notes-Setup.exe`](https://github.com/SkyTripathy/vector-notes/releases/download/v2.1.0/Vector-Notes-Setup.exe)** from [Releases](https://github.com/SkyTripathy/vector-notes/releases).
2. Double-click to install to `%LOCALAPPDATA%\Programs\Vector Notes` (automatically upgrades previous versions without touching your existing notes).
3. Launch **Vector Notes** from your Desktop or Start Menu.

### Option 2: Portable App
Extract and launch `release\Vector-Notes-win-x64\Vector Notes.exe` directly without installing.

---

## 🛠️ Tech Stack

- **Desktop Shell**: [Electron](https://www.electronjs.org/) (v34)
- **Frontend**: [React 18](https://react.dev/) · [TypeScript 5](https://www.typescriptlang.org/)
- **Editor Engine**: [TipTap / ProseMirror](https://tiptap.dev/)
- **Build & Packaging**: [Vite 6](https://vitejs.dev/) · esbuild · Native .NET Self-Extracting Installer

---

## 🏗️ Building from Source

```bash
# 1. Clone repository
git clone https://github.com/SkyTripathy/vector-notes.git
cd vector-notes

# 2. Install dependencies
npm install

# 3. Run in development mode
npm run dev

# 4. Build portable app & standalone Vector-Notes-Setup.exe
npm run package:all
```

Output binaries are generated in `release/`:
- `release/Vector-Notes-Setup.exe`
- `release/Vector-Notes-win-x64/`

---

## 📄 License

Licensed under the [MIT License](LICENSE).
