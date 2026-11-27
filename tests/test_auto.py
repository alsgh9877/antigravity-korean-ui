"""Run the real one-shot Rust launcher against test-owned App update files."""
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
        raise SystemExit('The installed launcher integration test requires Windows.')
    executable = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / 'AntigravityKoreanAuto.exe'
    work = ROOT / '.test-work'
    work.mkdir(exist_ok=True)
    checks = []
    with tempfile.TemporaryDirectory(prefix='launch-integration-', dir=work) as temporary:
        root = Path(temporary)
        app = root / 'app'
        (app / 'resources').mkdir(parents=True)
        compiled = subprocess.run(['rustc', '--edition=2024', str(ROOT / 'tests/fixtures/launch_probe.rs'),
            '-O', '-o', str(app / 'Antigravity.exe')], capture_output=True, timeout=60)
        assert compiled.returncode == 0, compiled.stderr.decode(errors='replace')
        archive = app / 'resources/app.asar'
        originals = {version: fixture_archive(version) for version in ('2.35.0', '2.35.2', '2.36.0')}
        archive.write_bytes(originals['2.35.0'])
        _, contents = patch.read_archive(originals['2.35.0'])
        profile = {name: patch.digest(contents[name]) for name in patch.COMPATIBLE_MODULE_SHA256}
        for name in ('ui-ko.js', 'translation-core.js', 'locales/ko-KR.json', 'locales/ko-KR.patterns.json'):
            target = root / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / name, target)
        source = (ROOT / 'patch.py').read_text('utf-8')
        fixture_approvals = ('ORIGINAL_SHA256 = ' + repr(patch.digest(originals['2.35.0'])) + '\n'
            + 'REVIEWED_ORIGINALS = ' + repr({'2.35.2': patch.digest(originals['2.35.2'])}) + '\n'
            + 'COMPATIBLE_MODULE_SHA256 = ' + repr(profile) + '\n')
        assert source.count('if __name__ == "__main__":') == 1
        (root / 'patch.py').write_text(source.replace('if __name__ == "__main__":', fixture_approvals + '\nif __name__ == "__main__":'), encoding='utf-8')

        def cli(action, data=None):
            result = subprocess.run([str(executable), '--root', str(root), action],
                input=json.dumps(data).encode('utf-8') if data is not None else None,
                capture_output=True, timeout=90, creationflags=subprocess.CREATE_NO_WINDOW)
            assert result.returncode == 0, result.stderr.decode(errors='replace')
            return json.loads(result.stdout)

        def call(command, value=None):
            return cli('invoke', {'command': command, 'input': value or {}})

        def checked(name, condition):
            assert condition, name
            checks.append(name)
            print('PASS ' + name, flush=True)

        def set_enabled(value):
            revision = call('status')['value']['revision']
            return call('configure', {'enabled': value, 'expected_revision': revision, 'dry_run': False})

        def launch():
            proof = app / 'launch-proof.txt'
            before = proof.read_text() if proof.exists() else ''
            result = call('launch')
            assert result['ok'], result
            deadline = time.monotonic() + 6
            while time.monotonic() < deadline:
                if proof.exists():
                    after = proof.read_text()
                    if len(after) > len(before):
                        return after.splitlines()[-1]
                time.sleep(0.05)
            raise AssertionError('Detached test App did not produce startup proof')

        checked('initial setup', cli('setup', {'app_dir': str(app), 'python': sys.executable})['ok'])
        checked('setup preserves paths and configuration', cli('setup', {'app_dir': str(app), 'python': sys.executable})['value']['state'] == 'already_configured')
        checked('dry run preserves original', call('apply')['value']['dry_run'] and archive.read_bytes() == originals['2.35.0'])
        checked('unknown input rejected', not call('launch', {'shell': 'anything'})['ok'])
        checked('stale revision rejected', call('configure', {'enabled': True, 'expected_revision': 0, 'dry_run': False})['value']['error']['code'] == 'revision_conflict')
        checked('configure dry run preserves disabled state', call('configure', {'enabled': True, 'expected_revision': 1})['value']['dry_run'] and not call('status')['value']['enabled'])
        with mock_patch.object(patch, 'require_closed_app'):
            with patch.closed_app_guard(app):
                try:
                    subprocess.run([str(app / 'Antigravity.exe')], capture_output=True, timeout=5, creationflags=subprocess.CREATE_NO_WINDOW)
                except OSError:
                    checks.append('exclusive executable guard prevents startup')
                else:
                    raise AssertionError('App unexpectedly launched while guarded')
        checked('one-shot mode enabled', set_enabled(True)['ok'])
        status = call('status')['value']
        checked('no monitor or login startup', status['mode'] == 'on_launch' and not status['watcher_running'] and not status['startup_registered'])
        checked('patch installed before App image starts', launch() == 'patched' and call('status')['value']['patch']['patchCurrent'])
        old_backup = (root / '.patch-state/2.35.0/original.asar').read_bytes()
        mtime = archive.stat().st_mtime_ns
        checked('unchanged launch does not replace archive', launch() == 'patched' and archive.stat().st_mtime_ns == mtime)
        archive.write_bytes(originals['2.35.2'])
        time.sleep(0.5)
        checked('no idle update monitoring', archive.read_bytes() == originals['2.35.2'])
        checked('updated App patched on its next launch', launch() == 'patched' and call('status')['value']['patch']['version'] == '2.35.2')
        checked('version originals remain separate', (root / '.patch-state/2.35.0/original.asar').read_bytes() == old_backup
            and (root / '.patch-state/2.35.2/original.asar').read_bytes() == originals['2.35.2'])
        header, files = patch.read_archive(fixture_archive('2.36.1'))
        files['dist/preload.js'] += b'// changed upstream module\n'
        unsupported = patch.write_archive(header, files)
        archive.write_bytes(unsupported)
        checked('unknown modules launch untouched and need review', launch() == 'original' and archive.read_bytes() == unsupported
            and call('status')['value']['last_result']['state'] == 'needs_review')
        archive.write_bytes(originals['2.36.0'])
        checked('identical-module update patches before launch', launch() == 'patched' and call('status')['value']['patch']['patchCurrent'])
        checked('disable applies without starting a monitor', set_enabled(False)['ok'] and not call('status')['value']['enabled'])
        checked('restore returns version original bytes', call('restore', {'dry_run': False})['value']['state'] == 'restored'
            and archive.read_bytes() == originals['2.36.0'])
        checked('disabled launch preserves restored original', launch() == 'original' and archive.read_bytes() == originals['2.36.0'])
        checked('legacy monitor command cannot start', cli('watch')['value']['error']['code'] == 'monitor_removed')
        environment = dict(os.environ, AG_KO_FIXTURE_ROOT=str(root))
        ps = "Get-CimInstance Win32_Process -Filter \"Name='AntigravityKoreanAuto.exe'\" | Where-Object {$_.CommandLine -and $_.CommandLine.Contains($env:AG_KO_FIXTURE_ROOT)} | Select-Object -ExpandProperty ProcessId"
        processes = subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-Command',ps],
            env=environment,capture_output=True,timeout=15,creationflags=subprocess.CREATE_NO_WINDOW)
        checked('no launcher process remains', processes.returncode == 0 and not processes.stdout.strip())
    report = {'checks': len(checks), 'passed': len(checks), 'names': checks,
        'scope': 'Real one-shot Rust launcher and a compiled test-owned App; no Google App files or user conversations modified.'}
    (work / 'auto-integration-result.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
