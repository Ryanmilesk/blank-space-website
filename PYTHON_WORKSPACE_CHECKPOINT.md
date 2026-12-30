# Python Workspace — current continuation checkpoint

The former editing-only milestone (5757337) is preserved in Git history. The
signed-in shortcut fix f4c0b8b is live and Pages verified. The continuation adds a
real, tested MicroPython runtime; the current build/protocol/limits/license record
is **python-runtime/README.md** and integrity metadata is **python-runtime/manifest.js**.

## Entry points and behavior
- Signed-in **Home → Python Workspace**, directly below the heading; also
  **My Projects → Python Workspace**, **Create → Python Workspace** and Classroom.
  No course/project content required; Learning disabled hides shortcuts. No new tab.
- Public standalone `python-workspace.html`; no login, account, AI or project import.
- Run: current own source. Test: first review editable assertions, then run code +
  assertions. Stop cancels loading or terminates execution; every run starts fresh.
- Copy/download/indent/starter tasks/unsaved guards are retained. Downloaded empty
  HTML excludes current code/output and remains editing-only offline.

## Verified boundary
Pinned MicroPython v1.27.0 / source 78ff170de9e32c79db6e64d3e33d2bd60002bdcd,
Emscripten 4.0.18; no VFS/JS/JSFFI/FFI/uctypes/network/socket/machine/native emitter.
Parent transports hashes/bytes/source only. Opaque `sandbox="allow-scripts"`
srcdoc (no same-origin) creates a disposable worker; CSP denies child network and
subframes, worker host APIs are removed, actual storage/cookie/parent denial checked.
Strict nonce/window/origin/schema/size checks; output is inert text only. No tools,
app writes, credentials, app storage, server execution or provider requests.

Compiled WASM min/max are both 8 MiB, checked again on instantiation by denied grow;
Python heap 2 MiB (browser overhead separate), 2.5-second worker/4-second parent
limits, raw-byte output cap 16 KiB even without newline, source 28 KB including
tests. Stop/pagehide/hidden-tab dispose worker; lazy assets have 15-second abort.
First launch about 402 KiB including loader. No private service-worker cache.

## Tests / remaining owner checks
Passed synthetic real WASM and UI suites: python-runtime-content.py,
python-runner.cjs, python-runner-ui.cjs, python-workspace-content.py,
python-workspace-ui.cjs, python-shortcuts.cjs, plus existing Practice Lab content/UI
and code-approval UI regressions. They cover real Python/GC/memory/errors/output,
assertions, timeout/Stop/restart, isolation/network/bridge probes, forged messages,
corrupt bytes, disabled Learning/empty content, keyboard/overflow and exports.

Physical Android/iOS, Firefox/Safari and Pydroid were not tested. Managed browser
blocks file://; downloaded bytes were tested offline in a document instead. Runtime
offline use is not promised. Unsupported browser isolation fails closed, leaving
copy/download. No paid services, migration, permission, backend, live project/code,
provider or real-member data changes. Do not expand the scope into later phases.
