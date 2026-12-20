# PhotoVerse AI — TODO

## Release blockers

- [ ] Install/repair Windows Rust MSVC target and linker; pass `cargo check`.
- [ ] Pass `cargo tauri build` on Windows.
- [ ] Upgrade vulnerable development dependencies (full audit currently reports 11 findings; production-only audit is clean).
- [ ] Add automated tests; Vitest currently finds no test files.
- [ ] Run the desktop app and verify drive discovery, scanning, thumbnails, offline/reconnect handling, and original-file safety.
- [ ] Verify CI and install-test the generated Windows package.

## Phase 1 — Core desktop library

- [x] React/TypeScript + Tauri project structure and SQLite/Rust backend scaffolding exist.
- [x] Frontend production bundle builds.
- [ ] Verify backend compilation and app startup.
- [ ] End-to-end test storage discovery, scanning, thumbnailing, and offline drives.

## Later phases

- [ ] Reconcile implemented UI actions with backend commands; remove or wire up nonfunctional controls.
- [ ] Verify people/face workflows and local model inference.
- [ ] Verify categorization, search, and duplicate review.
- [ ] Verify video playback/editing/export and teleprompter.
- [ ] Add backup/restore and large-library performance tests.
- [ ] Produce and test signed/distributable installers for target platforms.
