from pathlib import Path
import base64
import hashlib
import json
import re

root = Path('python-runtime')
manifest = (root / 'manifest.js').read_text()
assets = json.loads(re.search(r'assets=(\[.*?\]);', manifest).group(1))
for asset in assets:
    data = Path(asset['path'][2:]).read_bytes()
    assert len(data) == asset['bytes']
    assert hashlib.sha256(data).hexdigest() == asset['sha256']
frame_hash = base64.b64encode(hashlib.sha256((root / 'frame.js').read_bytes()).digest()).decode()
assert json.loads(re.search(r'frameHash=(".*?");', manifest).group(1)) == frame_hash
data = (root / 'assets/micropython.wasm').read_bytes()
assert data[:8] == b'\0asm\x01\0\0\0'
offset = 8
def leb():
    global offset
    value = shift = 0
    while True:
        b = data[offset]
        offset += 1
        value |= (b & 127) << shift
        if not b & 128:
            return value
        shift += 7
memory = None
while offset < len(data):
    section = data[offset]
    offset += 1
    length = leb()
    end = offset + length
    if section == 5:
        assert leb() == 1
        flags, initial = leb(), leb()
        maximum = leb() if flags & 1 else None
        memory = (flags, initial, maximum)
    offset = end
assert memory == (1, 128, 128), 'Compiled WASM must declare initial AND maximum 8 MiB: ' + str(memory)
js = (root / 'assets/micropython.js').read_text()
assert not re.search(r'\beval\s*\(|\bnew\s+Function\b', js)
bindings = re.search(r'var wasmImports=\{([^}]+)\}', js).group(1)
allowed = {'__abort_js', '__emscripten_throw_longjmp', '_emscripten_resize_heap', '_emscripten_scan_registers', '_fd_write', 'bs_emit'}
assert all(v in allowed or v.startswith('invoke_') for _, v in (pair.split(':') for pair in bindings.split(','))), bindings
for setting in ['MICROPY_PY_JS', 'MICROPY_PY_JSFFI', 'MICROPY_PY_SOCKET', 'MICROPY_PY_NETWORK', 'MICROPY_VFS', 'MICROPY_PY_IO', 'MICROPY_PY_FFI', 'MICROPY_PY_UCTYPES']:
    assert '#define ' + setting + ' (0)' in (root / 'port/mpconfigport.h').read_text()
assert 'heap[2 * 1024 * 1024]' in (root / 'port/main.c').read_text()
assert all((root / 'LICENSES' / f).stat().st_size > 1000 for f in ['MicroPython-LICENSE', 'Emscripten-LICENSE', 'musl-LICENSE'])
print('Runtime integrity/build checks passed: SHA-256 pins, exact compiled 8 MiB min/max WASM memory, auditable stdio/GC/longjmp-only imports, no JS eval, host modules disabled and licenses present. Lazy assets:', sum(a['bytes'] for a in assets), 'bytes.')
