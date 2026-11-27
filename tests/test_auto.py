"""Exercise the shipped Rust worker against test-owned ASAR updates on Windows."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
from unittest.mock import patch as mock_patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / 'tests'))
import patch
from test_patch import fixture_archive


def main():
    if os.name != 'nt':
        raise SystemExit('The installed worker integration test requires Windows.')
    executable = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / 'AntigravityKoreanAuto.exe'
    if not executable.is_file():
        raise SystemExit('Build auto-patch and pass its executable path.')
    work = ROOT / '.test-work'
    work.mkdir(exist_ok=True)
    checks = []
    worker = None
    with tempfile.TemporaryDirectory(prefix='auto-integration-', dir=work) as folder:
        root = Path(folder)
        app = root / 'test App'
        (app / 'resources').mkdir(parents=True)
        shutil.copy2(executable, app / 'Antigravity.exe')
        archive = app / 'resources/app.asar'
        originals = {version: fixture_archive(version) for version in ('2.35.0', '2.35.2', '2.36.0')}
        archive.write_bytes(originals['2.35.0'])
        _, contents = patch.read_archive(originals['2.35.0'])
        profile = {name: patch.digest(contents[name]) for name in patch.COMPATIBLE_MODULE_SHA256}
        for name in ('ui-ko.js', 'translation-core.js', 'locales/ko-KR.json', 'locales/ko-KR.patterns.json'):
            target = root / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / name, target)
        # Substitute only fixture approval hashes, in a private copy of the real
        # engine. Production source/installed App/registry are never changed.
        source = (ROOT / 'patch.py').read_text('utf-8')
        fixture_constants = ('\n# Test-owned ASAR approvals only.\n'
            + 'ORIGINAL_SHA256 = ' + repr(patch.digest(originals['2.35.0'])) + '\n'
            + 'REVIEWED_ORIGINALS = ' + repr({'2.35.2': patch.digest(originals['2.35.2'])}) + '\n'
            + 'COMPATIBLE_MODULE_SHA256 = ' + repr(profile) + '\n')
        source = source.replace('if __name__ == "__main__":', fixture_constants + '\nif __name__ == "__main__":')
        (root / 'patch.py').write_text(source, encoding='utf-8')
        config_path = root / '.auto-state/config.json'

        def cli(action, value=None):
            args = [str(executable), '--root', str(root), action]
            result = subprocess.run(args, input=json.dumps(value).encode() if value is not None else None,
                capture_output=True, timeout=90, creationflags=subprocess.CREATE_NO_WINDOW)
            assert result.returncode == 0, result.stderr.decode('utf-8', errors='replace')
            return json.loads(result.stdout)

        def call(command, value=None):
            return cli('invoke', {'command': command, 'input': value or {}})

        def checked(name, condition):
            assert condition, name
            checks.append(name)
            print('PASS ' + name, flush=True)

        def configure_fixture(enabled):
            config = json.loads(config_path.read_text('utf-8'))
            config['enabled'] = enabled
            config['revision'] += 1
            temporary = config_path.with_suffix('.pending')
            temporary.write_text(json.dumps(config), encoding='utf-8')
            os.replace(temporary, config_path)

        def wait_for(state, version=None):
            deadline = time.monotonic() + 55
            last = None
            while time.monotonic() < deadline:
                if worker.poll() is not None:
                    raise AssertionError('Worker exited unexpectedly: ' + worker.communicate()[0].decode())
                try:
                    last = json.loads((root / '.auto-state/last-result.json').read_text('utf-8'))
                except (FileNotFoundError, json.JSONDecodeError):
                    pass
                if last and last['state'] == state and (not version or last.get('details', {}).get('patch', {}).get('version') == version):
                    return last
                time.sleep(0.25)
            raise AssertionError(f'Expected {state} {version}; last={last}')

        try:
            checked('initial setup', cli('setup', {'app_dir': str(app), 'python': sys.executable})['ok'])
            checked('setup is idempotent', cli('setup', {'app_dir': str(app), 'python': sys.executable})['value']['state'] == 'already_configured')
            checked('dry run preserves original', call('apply')['value']['dry_run'] and archive.read_bytes() == originals['2.35.0'])
            checked('unknown input is rejected', not call('apply', {'dry_run': False, 'run_shell': 'anything'})['ok'])
            checked('stale revision is rejected', call('configure', {'enabled': True, 'expected_revision': 0, 'dry_run': False})['value']['error']['code'] == 'revision_conflict')
            # Prove the OS sharing guard actually prevents fresh image startup.
            with mock_patch.object(patch, 'require_closed_app'):
                with patch.closed_app_guard(app):
                    try:
                        subprocess.run([str(app / 'Antigravity.exe'), 'help'], capture_output=True,
                            timeout=5, creationflags=subprocess.CREATE_NO_WINDOW)
                    except OSError:
                        checks.append('exclusive executable guard prevents launch')
                    else:
                        raise AssertionError('Executable unexpectedly launched while guarded')
            probe = subprocess.run([str(app / 'Antigravity.exe'), 'help'], capture_output=True,
                timeout=5, creationflags=subprocess.CREATE_NO_WINDOW)
            checked('executable guard is released', probe.returncode == 0 and json.loads(probe.stdout)['ok'])
            configure_fixture(True)
            worker = subprocess.Popen([str(executable), '--root', str(root), 'watch'], stdout=subprocess.PIPE,
                stderr=subprocess.PIPE, creationflags=subprocess.CREATE_NO_WINDOW)
            wait_for('applied', '2.35.0')
            old_backup = (root / '.patch-state/2.35.0/original.asar').read_bytes()
            checked('automatic initial apply with immutable backup', old_backup == originals['2.35.0'] and call('status')['value']['patch']['patchCurrent'])
            checked('singleton watcher', cli('watch')['value']['state'] == 'already_watching')
            checked('restore requires disabling auto', call('restore', {'dry_run': False})['value']['error']['code'] == 'disable_auto_first')

            archive.write_bytes(originals['2.35.2'])
            wait_for('applied', '2.35.2')
            checked('upgrade automatically reapplied', call('status')['value']['patch']['version'] == '2.35.2')
            checked('version backups remain separate', (root / '.patch-state/2.35.0/original.asar').read_bytes() == old_backup
                and (root / '.patch-state/2.35.2/original.asar').read_bytes() == originals['2.35.2'])

            header, changed_files = patch.read_archive(fixture_archive('2.36.1'))
            changed_files['dist/preload.js'] += b'// unreviewed upstream change\n'
            unsupported = patch.write_archive(header, changed_files)
            archive.write_bytes(unsupported)
            wait_for('needs_review')
            checked('changed module is preserved for review', archive.read_bytes() == unsupported and not (root / '.patch-state/2.36.1/original.asar').exists())

            archive.write_bytes(b'partial update')
            wait_for('deferred')
            checked('partial update is preserved', archive.read_bytes() == b'partial update')
            archive.write_bytes(originals['2.36.0'])
            wait_for('applied', '2.36.0')
            checked('compatible update recovers after partial write', call('status')['value']['patch']['patchCurrent'])

            configure_fixture(False)
            worker.wait(timeout=10)
            checked('worker exits after disabling', worker.returncode == 0)
            patched = archive.read_bytes()
            checked('restore dry run preserves current patch', call('restore')['value']['dry_run'] and archive.read_bytes() == patched)
            checked('restore returns byte-identical version original', call('restore', {'dry_run': False})['value']['state'] == 'restored'
                and archive.read_bytes() == originals['2.36.0'])
            time.sleep(3.5)
            checked('disabled auto does not undo restore', archive.read_bytes() == originals['2.36.0'])
        finally:
            if worker is not None and worker.poll() is None:
                if config_path.exists():
                    configure_fixture(False)
                try:
                    worker.wait(timeout=12)
                except subprocess.TimeoutExpired:
                    worker.terminate()  # Only this test-owned watcher.
                    worker.wait(timeout=5)
    report = {'checks': len(checks), 'passed': len(checks), 'names': checks,
        'scope': 'Test-owned ASAR updates and real Rust watcher/CLI/Python engine; no installed App or startup registry changed.'}
    (work / 'auto-integration-result.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
