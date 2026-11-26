# Antigravity Korean UI

A community Korean interface patch for the Windows Antigravity desktop app.
The catalog contains 580 source strings, alongside patterns for selected dynamic
UI messages such as keyboard shortcuts and quota refresh notices.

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

## Restore

Close Antigravity, then run the restore command.

```powershell
python patch.py restore
```

The patcher verifies the original backup and the currently installed file before
replacement. An app update or an unexpected modification cancels restoration.
Keep the state directory until restoration is no longer needed.

App updates can replace the patch. Version 0.1.0 supports the reviewed 2.35.0
build. Updated builds need their own compatibility validation.

## Design and scope

- A local preload hook translates matching UI text and selected accessibility
  attributes. A DOM observer handles newly rendered controls.
- The native menu patch preserves the existing action handlers and translates
  their labels.
- Protected selectors exclude Markdown content, code editors, terminals,
  editable values and embedded browser pages.
- The translation hook performs its work locally without network requests.
- Atomic file replacement, operation locking, ASAR integrity checks, input hashes,
  and original backups support retryable installation and restoration.

The source catalog is `locales/ko-KR.json`. It can serve as a starting point for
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
python -m unittest discover -s tests -v
```

Tests cover archive reconstruction, integrity failures, unexpected-version
rejection, repeated installation and byte-identical restoration. When Node.js
is available, they also check the generated JavaScript syntax.
