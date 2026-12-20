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
- Added a read-only Windows GitHub Actions verification job for pushes to `main`; it checks the frontend bundle and Rust backend. The release/installer job remains tag-only.
- Removed the stale embedded credential from the local `origin` URL. Publishing should use Git Credential Manager rather than a token in the URL.
- Corrected frontend/Rust enum serialization conventions for media, albums, duplicate types/resolutions, and project status.
- Replaced stale Tauri JS APIs and removed the unused generic shell-command wrapper.
- `rtk npm test -- --run` — **not run successfully**: Vitest reports no test files exist.

## Not verified / blockers

- Rust/Tauri compilation is **not yet verified**: the default compiler on `PATH` is a non-MSVC `gnullvm` build, while the MSVC toolchain is installed separately. Pointing Cargo at that toolchain gets as far as linking, but the usable linker/Windows SDK library setup is missing or misconfigured (`kernel32.lib` and other system libs cannot be found). Rust formatting parses the source successfully, but that is not a substitute for compilation.
- No verified desktop launch, media scan, drive reconnect, or installer.
- Full `npm audit` still reports **5 moderate development-dependency findings** in the ESLint dependency chain. No critical findings remain; production-only audit is clean.
- No automated frontend tests currently exist.
- The workflow change is pending locally and has not yet run on GitHub. Source changes have not been pushed or released. Several pre-existing build logs/helper files remain untracked.

## Next development task

1. Commit and push the pending workflow change using Git Credential Manager; complete any browser sign-in prompt locally.
2. Check the Windows Actions verification result and fix any Rust compile errors it reports.
3. Only after verification succeeds, run the tag-based installer build and install-test the result.
4. Resolve the remaining moderate ESLint dependency findings, add focused tests, and exercise the app against disposable sample media.

## Security reminder

The GitHub token shared in the conversation was revoked by the user. Never reuse or commit it. Authenticate through GitHub's normal sign-in flow if publishing is needed.
