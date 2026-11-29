# Antigravity Korean UI

A community Korean UI patch for the Windows Antigravity desktop app. **0.3.2 translates native conversation context menus and their Copy/Split submenus.** Compatible updates are checked once when the Korean shortcut is used, with no resident monitoring. Includes 3,352 exact translations and 368 dynamic patterns. Reviewed originals: **App 2.35.0 and 2.35.2, Windows 11 x64**. Native conversation menus were also checked on App 2.36.0 through the identical-module compatibility path. [Validation](VALIDATION-v0.3.2.md) · [Menu verification](VALIDATION-native-context-20261129.md) · [Attribution](NOTICE.md)

## Manual installation

Install Python 3.10 or newer. Finish ongoing work, close Antigravity and run from this repository folder:

```powershell
python patch.py status
python patch.py prepare
python patch.py install
```

Reopen the App after `installed`. Default installation: `%LOCALAPPDATA%\Programs\Antigravity`. Pass `--app-dir 'D:\Apps\Antigravity'` to each command for another installation. Backups are stored in `.patch-state/<actual-app-version>/`. Keep that root when upgrading an older patch; `--state-dir` selects another root.

## Apply on the next launch after an update

0.3.1 removes resident monitoring and sign-in startup. Install Python 3.10+ and extract the Windows release ZIP into a permanent folder, preserving `.patch-state` backups. Existing0.3.0 users first run its `disable-auto.ps1` before replacing the executable.

```powershell
.\install-auto.ps1
.\auto.ps1 status
```

Use the **Antigravity 한국어** shortcut created on the desktop and Start menu. It checks once, patches a compatible update before App startup and exits. Status reports `mode:on_launch`, `watcher_running:false`, `startup_registered:false`. Unchanged archives are not replaced.

The official updater's immediate restart launches the original executable directly. If it opens in English, close it and reopen with the Korean shortcut. No updater event monitor or background polling is installed. Existing work is never terminated.

Rust owns the one-shot controller and typed `status/apply/configure/restore/launch/batch` domain. Python still transforms ASAR and JavaScript localizes UI. [Detailed guide](AUTO-PATCH.md)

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

Integration tests use test-owned ASARs, not Google updates or a live account. [Validation](VALIDATION-v0.3.2.md) records the package checks and links to installed-App evidence. User messages, code, terminals, input values and external pages remain protected. Google binaries, backups, credentials and user profiles are excluded from releases.
