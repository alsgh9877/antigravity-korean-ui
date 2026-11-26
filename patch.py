"""Version-checked Korean UI patch for the Windows Antigravity desktop app."""
import argparse
from contextlib import contextmanager
import copy
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

VERSION = "2.35.0"
ORIGINAL_SHA256 = "99ff7f6cf1219f46c8437df65ca866e384836b5230adba8efd91b3152f823e15"
ROOT = Path(__file__).resolve().parent
MARKER = b"__antigravityKoreanUI"
NATIVE_DIALOG_HOOK = """
function koreanDialogOptions(options) {
    if (!options || typeof options !== 'object') return options;
    const localized = {...options};
    for (const key of ['title', 'message', 'detail', 'buttonLabel']) {
        if (typeof localized[key] === 'string') localized[key] = koreanNativeTranslate(localized[key]);
    }
    if (Array.isArray(localized.buttons)) localized.buttons = localized.buttons.map(text => typeof text === 'string' ? koreanNativeTranslate(text) : text);
    if (Array.isArray(localized.filters)) localized.filters = localized.filters.map(filter => ({...filter, name: typeof filter.name === 'string' ? koreanNativeTranslate(filter.name) : filter.name}));
    return localized;
}
if (electron_1.dialog) {
    for (const method of ['showMessageBox', 'showMessageBoxSync', 'showOpenDialog', 'showOpenDialogSync', 'showSaveDialog', 'showSaveDialogSync']) {
        const original = electron_1.dialog[method];
        if (typeof original !== 'function') continue;
        electron_1.dialog[method] = function(...args) {
            const hasWindow = typeof electron_1.BrowserWindow === 'function' && args[0] instanceof electron_1.BrowserWindow;
            const index = hasWindow || (args.length > 1 && args[1] && typeof args[1] === 'object') ? 1 : 0;
            if (index < args.length) args[index] = koreanDialogOptions(args[index]);
            return original.apply(this, args);
        };
    }
    const originalErrorBox = electron_1.dialog.showErrorBox;
    if (typeof originalErrorBox === 'function') electron_1.dialog.showErrorBox = function(title, content) {
        return originalErrorBox.call(this, koreanNativeTranslate(title), koreanNativeTranslate(content));
    };
}
"""


def digest(data):
    return hashlib.sha256(data).hexdigest()


def entries(tree, parent=""):
    for name, entry in tree.items():
        path = f"{parent}/{name}" if parent else name
        if "files" in entry:
            yield from entries(entry["files"], path)
        else:
            yield path, entry


def read_archive(raw):
    if len(raw) < 16:
        raise ValueError("ASAR header is truncated")
    size, header_size, payload_size, json_size = struct.unpack("<4I", raw[:16])
    if (size != 4 or payload_size + 4 != header_size
            or json_size > header_size - 8 or header_size + 8 > len(raw)):
        raise ValueError("Unexpected ASAR header")
    header = json.loads(raw[16:16 + json_size])
    files = {}
    for name, entry in entries(header["files"]):
        if "offset" not in entry:
            continue
        offset = int(entry["offset"])
        length = entry["size"]
        start = 8 + header_size + offset
        if offset < 0 or length < 0 or start + length > len(raw):
            raise ValueError(f"ASAR file has an invalid range: {name}")
        data = raw[start:start + length]
        integrity = entry.get("integrity")
        if integrity:
            if integrity.get("algorithm") != "SHA256" or digest(data) != integrity["hash"]:
                raise ValueError(f"ASAR file hash mismatch: {name}")
            block_size = integrity["blockSize"]
            if not isinstance(block_size, int) or block_size <= 0:
                raise ValueError(f"Invalid integrity block size: {name}")
            blocks = [digest(data[i:i + block_size]) for i in range(0, length, block_size)]
            if blocks != integrity["blocks"]:
                raise ValueError(f"ASAR block hash mismatch: {name}")
        files[name] = data
    return header, files


def write_archive(header, files):
    header = copy.deepcopy(header)
    offset = 0
    blobs = []
    for name, entry in entries(header["files"]):
        if name not in files:
            continue
        data = files[name]
        block_size = entry.get("integrity", {}).get("blockSize", 4194304)
        entry.update(offset=str(offset), size=len(data))
        entry["integrity"] = {
            "algorithm": "SHA256", "hash": digest(data), "blockSize": block_size,
            "blocks": [digest(data[i:i + block_size]) for i in range(0, len(data), block_size)],
        }
        offset += len(data)
        blobs.append(data)
    encoded = json.dumps(header, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    payload_size = (4 + len(encoded) + 3) & ~3
    header_pickle = struct.pack("<II", payload_size, len(encoded)) + encoded
    header_pickle += b"\0" * (payload_size - 4 - len(encoded))
    return struct.pack("<II", 4, len(header_pickle)) + header_pickle + b"".join(blobs)


def build_patch(original, source_dir=ROOT):
    header, original_files = read_archive(original)
    package = json.loads(original_files["package.json"])
    if package.get("name") != "antigravity" or package.get("version") != VERSION:
        raise ValueError(f"Supported target is Antigravity App {VERSION} for Windows x64")
    if digest(original) != ORIGINAL_SHA256:
        raise ValueError("The original ASAR differs from the reviewed build; no files were changed")
    if MARKER in original_files["dist/preload.js"]:
        raise ValueError("The input archive already has a Korean patch")
    dictionary = json.loads((source_dir / "locales/ko-KR.json").read_text("utf-8"))
    if not all(isinstance(k, str) and isinstance(v, str) for k, v in dictionary.items()):
        raise ValueError("Translation keys and values must be strings")
    patterns = json.loads((source_dir / "locales/ko-KR.patterns.json").read_text("utf-8"))
    if not isinstance(patterns, list) or any(
            not isinstance(p, dict) or not isinstance(p.get("source"), str)
            or not isinstance(p.get("target"), str) for p in patterns):
        raise ValueError("Translation patterns must contain string source and target fields")
    template = (source_dir / "ui-ko.js").read_text("utf-8")
    if template.count("__KOREAN_TRANSLATIONS__") != 1:
        raise ValueError("UI translation placeholder is missing or duplicated")
    if template.count("__KOREAN_PATTERNS__") != 1:
        raise ValueError("UI pattern placeholder is missing or duplicated")
    if template.count("__KOREAN_TRANSLATOR_CORE__") != 1:
        raise ValueError("UI translator placeholder is missing or duplicated")
    core = (source_dir / "translation-core.js").read_text("utf-8")
    ui_source = template.replace("__KOREAN_TRANSLATIONS__", json.dumps(dictionary, ensure_ascii=False))
    ui_source = ui_source.replace("__KOREAN_PATTERNS__", json.dumps(patterns, ensure_ascii=False))
    ui_source = ui_source.replace("__KOREAN_TRANSLATOR_CORE__", core)
    files = dict(original_files)
    files["dist/preload.js"] += ("\n" + ui_source).encode("utf-8")
    menu = files["dist/menu.js"].decode("utf-8")
    view_lookup = "item.label === 'View'"
    submenu_lookup = "item.label === submenuLabel"
    menu_set = "electron_1.Menu.setApplicationMenu(menu);"
    if menu.count(view_lookup) != 1 or menu.count(submenu_lookup) != 1 or menu.count(menu_set) != 2:
        raise ValueError("The native menu source differs from the reviewed version")
    menu_words = (
        "File", "Edit", "View", "Window", "Help", "New Window", "Close Window", "Zoom In",
        "Zoom Out", "Actual Size", "Reset Zoom", "Toggle Full Screen", "Minimize", "Maximize",
        "Reload", "Force Reload", "Quit", "Exit", "Undo", "Redo", "Cut", "Copy", "Paste",
        "Select All", "Docs", "Connect to WSL", "Reopen Locally",
    )
    for key in menu_words:
        if key not in dictionary:
            raise ValueError(f"Missing required native menu translation: {key}")
    labels = dictionary
    menu = menu.replace(view_lookup, "(item.label === 'View' || item.label === koreanMenuLabels.View)")
    menu = menu.replace(submenu_lookup, "(item.label === submenuLabel || item.label === koreanMenuLabels[submenuLabel])")
    menu = menu.replace(menu_set, "localizeNativeMenu(menu);\n    " + menu_set)
    menu += "\nconst koreanMenuLabels = " + json.dumps(labels, ensure_ascii=False) + ";\n"
    menu += """
function localizeNativeMenu(menu) {
    for (const item of menu.items ?? []) {
        const replacement = koreanMenuLabels[item.label];
        if (replacement) item.label = replacement;
        if (item.submenu) localizeNativeMenu(item.submenu);
    }
}
"""
    files["dist/menu.js"] = menu.encode("utf-8")
    files["dist/menu.js"] += ("\n" + core + "\nconst koreanNativeTranslate = createKoreanTranslator(koreanMenuLabels, " + json.dumps(patterns, ensure_ascii=False) + ");\n" + NATIVE_DIALOG_HOOK).encode("utf-8")
    updater = files["dist/updater.js"].decode("utf-8")
    for name, english in (("CheckForUpdates", "Check for Updates"),
                          ("CheckingForUpdates", "Checking for Updates..."),
                          ("DownloadingUpdate", "Downloading Update..."),
                          ("RestartToUpdate", "Restart to Update")):
        original_line = f'MenuUpdateStep["{name}"] = "{english}";'
        if updater.count(original_line) != 1:
            raise ValueError("The native updater menu differs from the reviewed version")
        updater = updater.replace(original_line, f'MenuUpdateStep["{name}"] = ' + json.dumps(dictionary[english], ensure_ascii=False) + ';')
    files["dist/updater.js"] = updater.encode("utf-8")
    patched = write_archive(header, files)
    _, verified = read_archive(patched)
    changed = [name for name, data in verified.items() if data != original_files[name]]
    if set(changed) != {"dist/menu.js", "dist/preload.js", "dist/updater.js"}:
        raise ValueError(f"Unexpected changed files: {changed}")
    return patched, {"translations": len(dictionary), "patterns": len(patterns), "verifiedFiles": len(verified), "changedFiles": changed}


def atomic_write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, prefix=path.name + ".", suffix=".tmp", delete=False) as handle:
        temporary = Path(handle.name)
        try:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        except BaseException:
            handle.close()
            temporary.unlink(missing_ok=True)
            raise
    try:
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


@contextmanager
def operation_lock(state_dir):
    state_dir.mkdir(parents=True, exist_ok=True)
    with (state_dir / ".operation.lock").open("a+b") as handle:
        handle.seek(0, os.SEEK_END)
        if handle.tell() == 0:
            handle.write(b"\0")
            handle.flush()
        handle.seek(0)
        if os.name == "nt":
            import msvcrt
            try:
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError as error:
                raise ValueError("Another patch operation is using this state folder") from error
        else:
            import fcntl
            fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        try:
            yield
        finally:
            handle.seek(0)
            if os.name == "nt":
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


def require_closed_app(app_dir):
    if os.name != "nt":
        raise ValueError("Installing or restoring this release requires Windows")
    environment = dict(os.environ, ANTIGRAVITY_KO_TARGET=str((app_dir / "Antigravity.exe").resolve()))
    command = (
        "$ErrorActionPreference='Stop'; "
        "$running=Get-CimInstance Win32_Process -Filter \"Name='Antigravity.exe'\" | "
        "Where-Object { $_.ExecutablePath -eq $env:ANTIGRAVITY_KO_TARGET }; "
        "if($running){exit 10}; exit 0"
    )
    result = subprocess.run(
        ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", command],
        env=environment, capture_output=True, timeout=20,
        creationflags=subprocess.CREATE_NO_WINDOW,
    )
    if result.returncode == 10:
        raise ValueError("Close Antigravity before installing or restoring the patch")
    if result.returncode:
        raise ValueError("Could not verify that Antigravity is closed")


class Patch:
    def __init__(self, app_dir, state_dir):
        self.app_dir = app_dir.resolve()
        self.archive = self.app_dir / "resources/app.asar"
        self.state_dir = state_dir.resolve() / VERSION
        self.backup = self.state_dir / "original.asar"
        self.prepared = self.state_dir / "prepared.asar"
        self.manifest = self.state_dir / "manifest.json"

    def status(self):
        current = self.archive.read_bytes()
        _, files = read_archive(current)
        package = json.loads(files["package.json"])
        return {
            "version": package.get("version"), "sha256": digest(current),
            "supportedOriginal": digest(current) == ORIGINAL_SHA256,
            "koreanPatchDetected": MARKER in files.get("dist/preload.js", b""),
            "backupAvailable": self.backup.exists() and digest(self.backup.read_bytes()) == ORIGINAL_SHA256,
        }

    def prepare(self):
        with operation_lock(self.state_dir):
            current = self.archive.read_bytes()
            original = current
            if self.manifest.exists() and self.backup.exists():
                previous = json.loads(self.manifest.read_text("utf-8"))
                if digest(current) == previous["patchedSHA256"]:
                    original = self.backup.read_bytes()
            patched, details = build_patch(original)
            if self.backup.exists() and self.backup.read_bytes() != original:
                raise ValueError("Existing backup differs from the reviewed original")
            if not self.backup.exists():
                atomic_write(self.backup, original)
            atomic_write(self.prepared, patched)
            manifest = {
                "version": VERSION, "originalSHA256": digest(original),
                "expectedInstalledSHA256": digest(current), "patchedSHA256": digest(patched), **details,
            }
            atomic_write(self.manifest, json.dumps(manifest, indent=2).encode("utf-8"))
            return {"status": "prepared", **manifest}

    def install(self):
        with operation_lock(self.state_dir):
            manifest = json.loads(self.manifest.read_text("utf-8"))
            current_hash = digest(self.archive.read_bytes())
            if current_hash == manifest["patchedSHA256"]:
                return {"status": "already_installed", "version": VERSION}
            if current_hash != manifest["expectedInstalledSHA256"]:
                raise ValueError("Installed app changed after prepare; installation was cancelled")
            patched = self.prepared.read_bytes()
            if digest(patched) != manifest["patchedSHA256"]:
                raise ValueError("Prepared patch hash mismatch")
            if digest(self.backup.read_bytes()) != manifest["originalSHA256"]:
                raise ValueError("Original backup hash mismatch")
            read_archive(patched)
            require_closed_app(self.app_dir)
            if digest(self.archive.read_bytes()) != current_hash:
                raise ValueError("App changed during the preflight check")
            atomic_write(self.archive, patched)
            return {"status": "installed", "version": VERSION, "sha256": digest(patched)}

    def restore(self):
        with operation_lock(self.state_dir):
            manifest = json.loads(self.manifest.read_text("utf-8"))
            current_hash = digest(self.archive.read_bytes())
            if current_hash == manifest["originalSHA256"]:
                return {"status": "already_original", "version": VERSION}
            if current_hash != manifest["patchedSHA256"]:
                raise ValueError("The app has changed or updated; restore was cancelled")
            original = self.backup.read_bytes()
            if digest(original) != manifest["originalSHA256"] or digest(original) != ORIGINAL_SHA256:
                raise ValueError("Original backup hash mismatch")
            read_archive(original)
            require_closed_app(self.app_dir)
            if digest(self.archive.read_bytes()) != current_hash:
                raise ValueError("App changed during the preflight check")
            atomic_write(self.archive, original)
            return {"status": "restored", "version": VERSION, "sha256": digest(original)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["status", "prepare", "install", "restore"])
    default_app = Path(os.environ.get("LOCALAPPDATA", ".")) / "Programs/Antigravity"
    parser.add_argument("--app-dir", type=Path, default=default_app, help="Folder containing Antigravity.exe and resources/")
    parser.add_argument("--state-dir", type=Path, default=ROOT / ".patch-state", help="Local backup and prepared-patch folder")
    args = parser.parse_args()
    try:
        result = getattr(Patch(args.app_dir, args.state_dir), args.action)()
    except (OSError, ValueError, KeyError, struct.error, subprocess.SubprocessError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
