# PhotoVerse AI — Development Status

**Updated:** December 19, 2026
**Branch:** `main`
**Release readiness:** Not ready to install

## Verified in this workspace

- Repaired the malformed JSX in `Settings.tsx` and expression in `Viewer.tsx`.
- Repaired malformed Rust string literals in `src-tauri/src/lib.rs` and the Windows subsystem attribute in `src-tauri/src/main.rs`.
- `rtk npm run build` — **passes** (TypeScript and Vite production bundle).
- TypeScript `strict` remains enabled; unused-local/parameter checks are currently disabled because the existing UI contains unused scaffolding. This is a cleanup item, not a relaxation of strict type checking.
- `rtk cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` — **passes**.
- `rtk npm audit --omit=dev` — **0 production dependency vulnerabilities** after updating React Router to 7.18.8.
- Updated Vite/Rolldown and Vitest to address critical development-tool advisories; CI now selects Node 22.
- Corrected frontend/Rust enum serialization conventions for media, albums, duplicate types/resolutions, and project status.
- Replaced stale Tauri JS APIs and removed the unused generic shell-command wrapper.
- `rtk npm test -- --run` — **not run successfully**: Vitest reports no test files exist.

## Not verified / blockers

- Rust/Tauri compilation is **not yet verified**: the default compiler on `PATH` is a non-MSVC `gnullvm` build, while the MSVC toolchain is installed separately. Pointing Cargo at that toolchain gets as far as linking, but the usable linker/Windows SDK library setup is missing or misconfigured (`kernel32.lib` and other system libs cannot be found). Rust formatting parses the source successfully, but that is not a substitute for compilation.
- No verified desktop launch, media scan, drive reconnect, or installer.
- Full `npm audit` still reports **5 moderate development-dependency findings** in the ESLint dependency chain. No critical findings remain; production-only audit is clean.
- No automated frontend tests currently exist.
- Source/documentation changes are committed locally on `main`; they have not been pushed or released. Several pre-existing build logs/helper files remain untracked.

## Next development task

1. Resolve the Windows MSVC toolchain selection and linker/Windows SDK library paths, then run `cargo check` and the Tauri build.
2. Resolve the remaining moderate ESLint dependency findings and rerun build/tests/audit.
3. Add focused tests for the Tauri boundary, pagination, settings, and viewer.
4. Exercise the app against a disposable sample-media folder; verify scanning never alters originals.
5. Verify the CI workflow, then produce and install-test a Windows installer before tagging a release.

## Security reminder

The GitHub token shared in the conversation was revoked by the user. Never reuse or commit it. Authenticate through GitHub's normal sign-in flow if publishing is needed.
