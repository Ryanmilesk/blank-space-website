#!/usr/bin/env bash
# Task-local official Emscripten 4.0.18 SDK + MicroPython v1.27.0 source required.
set -euo pipefail
: "${MICROPYTHON_SOURCE:?Path to official pinned source checkout}"
: "${EMSDK:?Path to task-local Emscripten 4.0.18 SDK}"
test "$(git -C "$MICROPYTHON_SOURCE" rev-parse HEAD)" = 78ff170de9e32c79db6e64d3e33d2bd60002bdcd
runner_dir="$(cd "$(dirname "$0")" && pwd)"
source "$EMSDK/emsdk_env.sh"
emcc --version | head -1 | grep '4.0.18' >/dev/null
mkdir -p "$MICROPYTHON_SOURCE/ports/blankspace"
cp "$runner_dir"/port/* "$MICROPYTHON_SOURCE/ports/blankspace/"
make -C "$MICROPYTHON_SOURCE/ports/blankspace" clean
make -C "$MICROPYTHON_SOURCE/ports/blankspace" -j2
cp "$MICROPYTHON_SOURCE/ports/blankspace/build/micropython.js" "$runner_dir/assets/"
cp "$MICROPYTHON_SOURCE/ports/blankspace/build/micropython.wasm" "$runner_dir/assets/"
python "$runner_dir/manifest.py"
# Refresh the containing document's CSP only after reviewing changed bootstrap.
