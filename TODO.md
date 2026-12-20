# PhotoVerse AI — TODO

## Release blockers

- [ ] Configure Windows MSVC Rust compiler, linker, and Windows SDK libraries; pass `cargo check`.
- [ ] Pass `cargo tauri build` on Windows.
- [ ] Resolve remaining moderate ESLint development-dependency findings (production-only audit is clean).
- [ ] Add automated tests; Vitest currently finds no test files.
- [ ] Run the desktop app and verify drive discovery, scanning, thumbnails, offline/reconnect handling, and original-file safety.
- [ ] Verify CI and install-test the generated Windows package.
- [ ] Push the pending Windows verification workflow to `main` and inspect the Actions result.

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
