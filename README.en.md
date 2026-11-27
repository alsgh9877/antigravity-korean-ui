# Antigravity Korean UI

A community Korean UI patch for the Windows Antigravity desktop app. **0.3.0 adds automatic reapplication after App updates**, retaining 3,352 exact translations and 368 dynamic patterns. Reviewed originals: **App 2.35.0 and 2.35.2, Windows 11 x64**. [Validation](VALIDATION-v0.3.0.md) · [Attribution](NOTICE.md)

## Manual installation

Install Python 3.10 or newer. Finish ongoing work, close Antigravity and run from this repository folder:

```powershell
python patch.py status
python patch.py prepare
python patch.py install
```

Reopen the App after `installed`. Default installation: `%LOCALAPPDATA%\Programs\Antigravity`. Pass `--app-dir 'D:\Apps\Antigravity'` to each command for another installation. Backups are stored in `.patch-state/<actual-app-version>/`. Keep that root when upgrading an older patch; `--state-dir` selects another root.

## Automatic reapplication

Extract the Windows x64 release ZIP into a permanent folder. The Rust executable is included; the existing ASAR engine still needs Python.

```powershell
.\install-auto.ps1
.\auto.ps1 status
```

`enabled`, `startup_registered`, `watcher_running` should be `true`. The worker starts at Windows sign-in, detects replacements, backs up the new original and applies a compatible patch **after the App exits naturally**. It never terminates ongoing work. If the updater immediately reopens the App, reapplication waits for the next exit. Unknown modules produce `needs_review`.

Additional Antigravity 2.x builds are accepted only when all three complete patch modules match reviewed fingerprints. Structural compatibility is distinct from a full review of future versions. The worker downloads no code and opens no network server.

Source-only users build the executable first:

```powershell
cargo build --manifest-path auto-patch/Cargo.toml --release --locked
Copy-Item -LiteralPath './auto-patch/target/release/AntigravityKoreanAuto.exe' -Destination './AntigravityKoreanAuto.exe'
```

Rust handles monitoring, locks, startup, state and typed CLI/MCP commands; Python transforms ASAR, and JavaScript localizes the UI. `describe` generates `local-command-v1` schemas for `status`, `apply`, `configure`, `restore`, `batch`. `invoke` receives JSON stdin and uses the same domain core as CLI/MCP. Mutations default to `dry_run:true`; configuration checks `expected_revision`. `auto.ps1` reliably collects JSON in PowerShell without console windows. [Detailed guide](AUTO-PATCH.md)

## Disable and restore

```powershell
.\disable-auto.ps1
```

Then close the App and restore its byte-identical version original:

```powershell
python patch.py restore
```

Preserve `.patch-state` for recovery. Unknown installed archives are not overwritten. Re-enable with `install-auto.ps1`.

## Development

```powershell
npm ci --ignore-scripts --no-audit --no-fund
python tests/run_checks.py
cargo test --manifest-path auto-patch/Cargo.toml --locked
cargo build --manifest-path auto-patch/Cargo.toml --release --locked
python tests/test_auto.py auto-patch/target/release/AntigravityKoreanAuto.exe
```

Integration tests use test-owned ASARs, not Google updates or a live account. [Validation](VALIDATION-v0.3.0.md) records installed-App evidence and remaining English quota notices. User messages, code, terminals, input values and external pages remain protected. Google binaries, backups, credentials and user profiles are excluded from releases.
