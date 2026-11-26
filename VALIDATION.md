# Validation record

Validation date is 2026-11-26. The reviewed application is Antigravity App 2.35.0
on Windows 11 x64.

## Application UI

The local UI hook and native menu patch were applied to the installed app and
the app was restarted. The following surfaces were inspected visually or through
the native accessibility tree.

- Top-level workspace, view and window labels
- Sidebar new-conversation, automations, customizations and settings controls
- Settings navigation for General, Application, Appearance, Shortcuts,
  Notifications, Models and Browser
- General permissions and interface-layout controls
- Application settings and navigation from General to Application

The repository uses the same UI hook and catalog, repackaged with a portable
installer. UI coverage is partial. All 580 catalog entries have been loaded, and
selected controls have been inspected. Individual strings in every dialog,
permission scenario and future server-rendered page have additional coverage needs.

Protected selectors target Markdown content, editors, terminals, editable values
and embedded pages. Existing conversation titles remained visible during the
manual inspection. Generated responses and developer-tool workloads were outside
the manual regression run.

## Automated tests

`python -m unittest discover -s tests -v` passed 14 tests locally with zero skips.
They cover archive reconstruction, integrity rejection, exact-build checks,
changed-file scope, repeatable installation, byte-identical restoration,
interrupted replacement, process guards, preflight changes and operation locking.
The generated JavaScript passed Node.js syntax checks.

Tests generate synthetic archives locally. Application source archives are outside
the test fixtures and published repository.

## Original-archive integration

A separate local copy of the official original archive was used to run the
packaged `prepare`, `install` and `restore` commands. Its 790 archived files passed
integrity validation. The prepared patch changed `dist/menu.js` and
`dist/preload.js`. Restoration produced the exact original bytes.

Original SHA-256 is `99ff7f6cf1219f46c8437df65ca866e384836b5230adba8efd91b3152f823e15`.

The integration run used an isolated archive copy. The UI inspection above used
the installed application. Support for other app releases, operating systems and
CPU architectures needs a separate review.
