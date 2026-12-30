# blank.space local Python runtime

**MicroPython 1.27.0**, source commit
`78ff170de9e32c79db6e64d3e33d2bd60002bdcd`, compiled with the official
**Emscripten 4.0.18** SDK. This is a small Python implementation, not desktop
CPython. No package installation, input(), host files/devices, network, threads,
native code or JavaScript/FFI modules. Typical functions, loops, collections,
Unicode, exceptions and assertions work. Unsupported code returns an error.

## Boundary and limits
- The editor only edits, fetches/hashes static assets and transports an explicit
  source snapshot. It never evaluates Python or the runtime JS/WASM itself.
- Each Run/Test creates `sandbox="allow-scripts"` srcdoc, **without**
  `allow-same-origin`, then a fresh dedicated Blob worker inside it. The child
  checks actual parent/storage/cookie denial before accepting code. Child/worker
  CSP denies all network and subframes; worker host networking/storage/navigator
  APIs are removed too. The interpreter has no JS bridge, VFS, sockets, ctypes,
  machine or native emitter. Its only custom host hook is bounded output bytes.
- Parent/frame/worker use exact message schemas, fresh 128-bit nonces, source/
  origin checks and size limits; responses are only plain-text output/status.
  There are no app action, storage, navigation, account or server message handlers.
- WASM declares **8 MiB initial AND maximum memory**. Every instantiation also
  verifies that `memory.grow(1)` fails. Python GC heap is 2 MiB; this is not a
  claim that the whole browser process uses only 8 MiB.
- 28 KB UTF-8 source including tests, 2.5-second worker deadline and 4-second
  parent watchdog, combined 16 KiB stdout/stderr cap applied to raw bytes before
  newline buffering. Stop, pagehide and hidden-tab events dispose the worker.
  Download has a separate 15-second abort. No automatic retry or background run.
- Four lazy verified assets total **405,718 bytes**, plus controller/manifest
  roughly 5.5 KB: about **402 KiB** on first Run/Test, before HTTP compression.
  SHA-256 pins are in `manifest.js`; assets are fetched without credentials or
  referrer. Only public static assets may enter ordinary HTTP cache; source and
  output never enter URLs, requests, app storage or service-worker cache.
- Downloaded HTML is editing-only. Runtime offline operation is **not promised**.
  Unsupported sandbox/worker/CSP browsers fail closed; copy/download remain.

## Build / integrity / licenses
Source port and build flags are in `port/`. Given clean official pinned source
and a task-local Emscripten 4.0.18 SDK:

```sh
MICROPYTHON_SOURCE=/path/to/micropython EMSDK=/path/to/emsdk bash python-runtime/build.sh
python tests/python-runtime-content.py
python tests/python-workspace-content.py --write-csp
node tests/python-runner.cjs
node tests/python-runner-ui.cjs
```

Review every rebuilt artifact and protocol/bootstrap change before publishing.
Do not regenerate pins to silence an unexplained mismatch. Build tools are not
website dependencies. The SDK download is large; it is not sent to visitors.

MicroPython and the adapted minimal/webassembly embedding are MIT licensed.
The GC stack scan derives from upstream webassembly code, copyright 2013–2021
Damien P. George and 2017–2018 Rami Ali. Full notices: `LICENSES/MicroPython-LICENSE`,
`LICENSES/Emscripten-LICENSE` (MIT/UIUC), `LICENSES/musl-LICENSE` (libc/libm notices).
Pyodide research remains in the root research record but is not shipped/loaded.

## Verification limits
Genuine WASM fixtures verify print/functions/loops/assertions, syntax/runtime/
assertion errors, no-input/no-file/forbidden-module behavior, memory exhaustion,
recursion, infinite-loop timeout, newline and no-newline output caps, Stop/fresh
restart, hidden-tab cleanup, actual opaque parent/storage/cookie/network probes,
forged messages and tampered asset rejection. UI fixtures cover 360/390/1440,
keyboard resize, UTF-8 exports, assertion preview, failures and offline editing.
These are synthetic Chromium tests, not physical Android/iOS, Firefox/Safari,
Pydroid or a formal interpreter security audit. No production member data,
project edits, provider calls, migrations or paid services are involved.
