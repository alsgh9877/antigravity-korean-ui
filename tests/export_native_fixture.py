"""Create test-owned modules; no installed app, credentials, or Google assets."""
from pathlib import Path
from unittest.mock import patch as mock_patch

from test_patch import fixture_archive
import patch

ROOT = Path(__file__).resolve().parents[1]
original = fixture_archive()
with mock_patch.object(patch, 'ORIGINAL_SHA256', patch.digest(original)):
    candidate, _ = patch.build_patch(original)
_, files = patch.read_archive(candidate)
output = ROOT / '.test-work/native-fixture'
output.mkdir(parents=True, exist_ok=True)
for name in ('menu.js', 'updater.js'):
    (output / name).write_bytes(files['dist/' + name])
print('Native dialog fixture generated from test-owned source.')
