# Antigravity Korean UI

A community Korean interface patch for the Windows Antigravity desktop app.
Version **0.2.0** contains 3,308 exact source strings and 348 dynamic
message patterns, including permissions, models, errors and accessibility labels.
Its validation is documented in [VALIDATION-local.md](VALIDATION-local.md).

The reviewed target is **Antigravity App 2.35.0 on Windows 11 x64**. The patcher
checks both the application version and the original ASAR SHA-256. Other builds
require a separate compatibility review.

## Install

Install Python 3.10 or newer, download this repository, finish ongoing agent work,
and close Antigravity. Run these commands from the repository folder.

```powershell
python patch.py status
python patch.py prepare
python patch.py install
```

`prepare` creates a local original backup and candidate patch. Reopen Antigravity
after `install` reports `installed`. The default application folder is
`%LOCALAPPDATA%\Programs\Antigravity`. A custom installation accepts `--app-dir`.

```powershell
python patch.py prepare --app-dir "D:\Apps\Antigravity"
python patch.py install --app-dir "D:\Apps\Antigravity"
```

Backups and manifests are stored in `.patch-state/2.35.0`. `--state-dir` selects
another backup root. Use the same location for subsequent operations.

## Upgrade from 0.1.0

Close Antigravity and keep the existing `.patch-state` directory. Replace the
source files in the same directory with 0.2.0, then run `prepare` and `install`.
The patcher rebuilds from the verified original backup; restoring first is not
necessary. If extracting the new version into a different directory, pass the
previous state directory to both commands:

```powershell
python patch.py prepare --state-dir "G:\Tools\antigravity-korean-ui-v0.1.0\.patch-state"
python patch.py install --state-dir "G:\Tools\antigravity-korean-ui-v0.1.0\.patch-state"
```

Preparation reports 3,308 translations and 348 patterns. Use that same state
directory if restoring later.

## Restore

Close Antigravity, then run the restore command.

```powershell
python patch.py restore
```

The patcher verifies the original backup and the currently installed file before
replacement. An app update or an unexpected modification cancels restoration.
Keep the state directory until restoration is no longer needed.

App updates can replace the patch. Version 0.2.0 supports the reviewed 2.35.0
build. Updated builds need their own compatibility validation.

## Design and scope

- A local preload hook translates matching UI text and selected accessibility
  attributes. A DOM observer handles newly rendered controls.
- The native menu patch preserves the existing action handlers and translates
  their labels.
- Native dialogs share the same pure translator. File paths, option values,
  button indexes and dialog return values are preserved. Updater labels retain
  their original action dispatch.
- Protected selectors exclude Markdown content, code editors, terminals,
  editable values and embedded browser pages.
- The translation hook performs its work locally without network requests.
- Atomic file replacement, operation locking, ASAR integrity checks, input hashes,
  and original backups support retryable installation and restoration.

The source catalogs are `locales/ko-KR.json` and `locales/ko-KR.patterns.json`.
`translation-core.js` is shared by the renderer and native dialog hooks.
The catalogs can serve as a starting point for
an official locale catalog. The local workaround depends on the reviewed app
structure. Validation coverage and its limits are recorded in
[VALIDATION.md](VALIDATION.md).

## Attribution and contribution

Part of the translation catalog comes from the MIT-licensed
`hermits-diner/antigravity-korean` project. The original copyright and license
are retained. See [NOTICE.md](NOTICE.md) and [LICENSES/hermits-diner-MIT.txt](LICENSES/hermits-diner-MIT.txt).

The patch tooling and UI hook were developed with AI assistance. This independent
community project is distributed under the MIT license. Application binaries,
original ASAR archives and account data stay outside the published sources.

Translation corrections and compatibility reports are welcome. Include the app
version and a redacted error message when reporting a problem.

## Development

```powershell
npm ci --ignore-scripts --no-audit --no-fund
python tests/run_checks.py
```

The reproducible suite has 15 archive/install/upgrade checks, 8 DOM checks and
6 mocked native-dialog/updater checks. It uses Python and Node.js 24.15+ (24.x),
with a pinned development-only jsdom dependency, and runs without an installed
app or account. End users only need Python to apply the patch.
