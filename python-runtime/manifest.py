"""Regenerate public integrity pins only after rebuilding/reviewing local assets."""
from pathlib import Path
import base64
import hashlib
import json

root = Path(__file__).resolve().parent
files = [('assets/micropython.js', 'js'), ('assets/micropython.wasm', 'wasm'), ('worker.js', 'js'), ('frame.js', 'js')]
assets = [{'path': './python-runtime/' + p, 'kind': kind, 'bytes': (root / p).stat().st_size, 'sha256': hashlib.sha256((root / p).read_bytes()).hexdigest()} for p, kind in files]
frame_hash = base64.b64encode(hashlib.sha256((root / 'frame.js').read_bytes()).digest()).decode()
(root / 'manifest.js').write_text('export const assets=' + json.dumps(assets, separators=(',', ':')) + ';\nexport const frameHash=' + json.dumps(frame_hash) + ';\n')
print('Pinned lazy assets:', sum(a['bytes'] for a in assets), 'bytes; frame hash:', frame_hash)
