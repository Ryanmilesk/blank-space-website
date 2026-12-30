# Python Workspace — Phase 3 bounded milestone

## Shipped scope
Classroom → **Open Python Workspace**, beside the unchanged Practice Lab. Direct:
`python-workspace.html`. Public, self-contained ~21 KB editor; four short starter
tasks plus a blank file, indentation tools, editable assertion templates, UTF-8
copy/download and unsaved replacement/navigation warnings. Edits stay in memory.
Run/Stop/Test are disabled; expected output is explicitly reference text. No Python
is executed or sent to a server/AI. Project code and merge approvals are untouched.
Downloaded empty HTML omits edits and supports offline editing after opening;
Android file opening still depends on browser/file-manager support.

## Official runtime research, integrity and licensing
- MicroPython **v1.27.0**, resolved source commit
  `78ff170de9e32c79db6e64d3e33d2bd60002bdcd`, MIT source. The official WebAssembly
  README requires Emscripten (not installed here). `mpconfigport.h` exposes
  `MICROPY_PY_JSFFI`; the stock JS bridge is not an app security sandbox.
- Pyodide **0.29.3**, MPL-2.0 core with separate CPython/dependency licenses.
  Downloaded the official **5,986,900-byte** core archive outside the repository
  and verified its published SHA-256:
  `83b764fe1a0ab6a2d76dba035fbef7284e06dac945a958be2d6447eced592f5a`.
  WASM is 8,647,684 bytes; stdlib zip 2,423,989 bytes; wrapper 17,616 bytes.
  This is not a verified minimal browser transfer budget or memory cap.
- Exact official URLs/source hashes/archive metadata: `PYTHON_RUNTIME_RESEARCH.json`.
  No runtime bytes, packages, dependencies or borrowed source are shipped. Future
  redistribution needs the complete selected build's notices/dependency inventory.

## Next milestone — do not enable execution until all pass
1. Select/reproduce a pinned build. Prefer a small MicroPython build without JSFFI
   or other host/network bridges; measure compatibility, memory maximum and actual
   initial download. Do not treat a Python heap hint as a total WASM/process cap.
2. Build an opaque `sandbox="allow-scripts"` frame (no same-origin permission) or
   a dedicated isolated origin, with a disposable worker. Prove no app storage,
   cookies/auth, parent DOM, arbitrary networking, host files/devices or privileged
   JS bridge. CSP is defense in depth, not proof by itself. Current editor CSP
   denies workers/frames/network entirely; it is not a prepared execution sandbox.
3. On explicit launch only, verify self-hosted runtime hashes before transferring
   bytes to the isolated worker. Strict source/window/token/run-ID message schemas;
   bounded source and plain-text output only, no action/navigation/file APIs.
4. Enforce measured memory maximum, short wall-clock timeout, capped stdout/stderr,
   Stop via termination and fresh restart. No execution while hidden/abandoned.
5. Execute real browser fixtures: print/functions/loops, syntax error/assertions,
   failed assertion, unsupported input, infinite loop, output/memory exhaustion,
   clean restart and adversarial auth/parent/storage/network/file/device probes.
   Verify no server/provider calls or private service-worker cache writes. Existing
   editing-only tests are **not** substitutes for those execution/isolation tests.
6. Verify 360/390/desktop, keyboard/toolbar, lifecycle and physical Android; disclose
   limitations and runtime download. Claim runtime offline use only after testing.

Keep the current safe editing milestone live if any gate remains unverified.
