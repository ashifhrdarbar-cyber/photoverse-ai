# 🌌 PhotoVerse AI

**AI-powered universal photo & video management application** — A privacy-first, local-only desktop app that combines the best of Apple Photos, Google Photos, Adobe Lightroom, and modern AI-powered DAM software.

[![Build Status](https://github.com/ashifhrdarbar-cyber/photoverse-ai/actions/workflows/build.yml/badge.svg)](https://github.com/ashifhrdarbar-cyber/photoverse-ai/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Tauri](https://img.shields.io/badge/Tauri-2.0-blue)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-1.90+-orange)](https://rust-lang.org)
[![React](https://img.shields.io/badge/React-18-61dafb)](https://react.dev)

---

> **Development status (December 19, 2026):** PhotoVerse AI is still in development and is **not yet ready to install**. The frontend production build passes, but the Windows Tauri/Rust build and real-media workflows have not yet been verified. The features below describe the product goals; they should not be interpreted as a claim that every feature is currently implemented. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) and [TODO.md](TODO.md) for verified progress and remaining work.

## ✨ Features

The following are planned capabilities, being implemented and verified incrementally:

### 📁 Universal Media Discovery
- **Multi-drive indexing** — Internal, external USB, SSD, NAS, network drives simultaneously
- **Centralized catalog** — References original files in-place, never moves/deletes without approval
- **Offline media support** — Disconnected drives stay visible, auto-reconnect on reattach
- **Incremental scanning** — Resume after interruption, detects moved files via fingerprints

### 🤖 Local AI (100% Offline)
- **Face recognition** — Detect, group, name people across years/lighting/angles
- **Smart categorization** — Auto-tags: People, Places, Subjects, Events (beaches, weddings, pets, food, etc.)
- **Natural language search** — *"Photos of John at beach in 2023"*, *"Videos from last vacation"*
- **Duplicate detection** — Exact + perceptual hashes, side-by-side review, never auto-delete

### 🎬 Video Library & Creative Studio
- **Dedicated video section** — Thumbnails, preview frames, metadata, playback, tagging
- **Video editor** — Timeline, trim, reorder, transitions, text overlays, subtitles, audio mixing
- **Social formats** — 9:16 (Reels/Shorts/TikTok), 16:9 (YouTube), 1:1 (Instagram)
- **AI storytelling** — Select photos → get narrative, scripts, captions, music suggestions
- **Teleprompter** — Built-in script reader with adjustable speed/font, record while reading

### 🗂️ Organization
- Smart albums (auto-update by rules: person + date + location)
- Manual albums, collections, favorites, hidden, ratings, tags
- People/Places/Events sidebar navigation
- Drive dashboard (capacity, indexed counts, scan status)

---

## 🏗️ Architecture

| Layer | Technology |
|-------|------------|
| **Desktop** | Tauri 2 (Rust + WebView) |
| **Frontend** | React 18 + TypeScript + Tailwind CSS |
| **Backend** | Rust (async, multi-threaded) |
| **Database** | SQLite (sqlx, migrations) |
| **Media** | FFmpeg/FFprobe, ExifTool, OpenCV |
| **AI** | ONNX Runtime (local inference) |
| **Face** | Local CV models (no cloud) |

---

## 🚀 Quick Start

### Download Installer (Recommended)
1. Go to **[Releases](https://github.com/ashifhrdarbar-cyber/photoverse-ai/releases)**
2. Download latest photoverse-ai-windows.msi
3. Run installer → Launch PhotoVerse AI

### Build from Source
`ash
# Prerequisites
- Windows 10/11 with VS Build Tools (Desktop development with C++)
- Rust 1.90+ (MSVC toolchain): rustup default stable-x86_64-pc-windows-msvc
- Node.js 20+

# Build
git clone https://github.com/ashifhrdarbar-cyber/photoverse-ai.git
cd photoverse-ai
npm ci
cd src-tauri && cargo build --release
cd .. && npm run build && npm run tauri:build
# Output: src-tauri/target/release/bundle/msi/photoverse-ai-windows.msi
`

---

## 📖 Usage Guide

### First Run
1. **Storage Discovery Wizard** — Select drives/folders to index
2. **Scan** — Background indexing with progress
3. **Browse** — Library sidebar: All Photos, Videos, People, Places, Events

### Face Recognition
1. Open **People** section
2. Review "Unidentified Faces" → Name each person
3. Confirm/merge/split suggestions
4. Search: *"Show all photos of Sarah"*

### Smart Search Examples
- john beach 2023 → Photos of John at beach in 2023
- ideo vacation last month → Videos from last month's vacation
- camera:canon lens:50mm → Photos with specific gear
- people:3+ dog → Group photos with 3+ people and a dog

### Creative Studio
1. Select media → **Create Video** / **Slideshow** / **Story**
2. AI suggests narrative, captions, music
3. Edit in timeline editor
4. Export for target platform

---

## 🔒 Privacy & Security

| Principle | Implementation |
|-----------|----------------|
| **Local-first** | All AI/processing runs on your machine |
| **No cloud required** | Core features work 100% offline |
| **Face data stays local** | Embeddings never leave your PC |
| **Media never uploaded** | App only catalogs, references originals |
| **Open source** | Audit the code yourself |

---

## 🤝 Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Areas Needing Help
- 🌍 **Localization** (i18n support)
- 🎨 **UI/UX polish** (animations, accessibility)
- 🧪 **Testing** (unit, integration, E2E)
- 📚 **Documentation** (guides, API docs)
- 🐛 **Bug fixes** (issue triage, reproduction)
- ⚡ **Performance** (large library optimization)

### Development Setup
`ash
# Frontend dev server
npm run dev

# Backend (auto-reload via cargo watch)
cd src-tauri && cargo watch -x run

# Run tests
npm test
cd src-tauri && cargo test
`

---

## 🗺️ Roadmap

### Phase 1-2 ✅ (Current)
- [x] Core library, scanning, thumbnails, metadata
- [x] Search, albums, favorites, drive management
- [x] Face recognition, categorization, duplicates

### Phase 3-4 🚧 (In Progress)
- [ ] Video library enhancements (chapters, keyframes)
- [ ] Advanced search filters (EXIF, GPS, color)
- [ ] Batch operations (rename, move, export)

### Phase 5-6 📋 (Planned)
- [ ] Creative Studio full (templates, brand kits)
- [ ] Plugin system (custom AI models, exporters)
- [ ] Mobile companion app (read-only sync)

### Phase 7+ 🔮 (Future)
- [ ] Federated sharing (local network)
- [ ] Cloud backup (optional, encrypted)
- [ ] Collaborative albums

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

- **Tauri** — Secure, lightweight desktop framework
- **ONNX Runtime** — Cross-platform ML inference
- **FFmpeg/ExifTool** — Media processing backbone
- **Rust/React communities** — Amazing ecosystems

---

## 💬 Support

- **Issues**: [GitHub Issues](https://github.com/ashifhrdarbar-cyber/photoverse-ai/issues)
- **Discussions**: [GitHub Discussions](https://github.com/ashifhrdarbar-cyber/photoverse-ai/discussions)
- **Security**: Report via [security advisory](https://github.com/ashifhrdarbar-cyber/photoverse-ai/security/advisories/new)

---

**Built with ❤️ for photographers, creators, and anyone who values their memories.**
