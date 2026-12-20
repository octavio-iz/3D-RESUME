#!/bin/bash
# Build the working tree into a temp folder, serve it, and measure it in
# headless Chrome on a desktop profile and a phone profile (390x844, DPR 2,
# touch, 4x CPU throttle). Screenshots of every stop go to tools/perf/out/<tag>/.
# usage: bash tools/perf/run.sh <tag> [port] [shots|none]
set -e
export PATH=/usr/local/bin:$PATH
HERE="$(cd "$(dirname "$0")" && pwd)"
TAG=$1; PORT=${2:-5180}; SHOTS=${3:-shots}
DIST="$(mktemp -d)/dist-$TAG"
cd "$HERE/../.."
npx vite build --outDir "$DIST" --emptyOutDir >/dev/null 2>&1
lsof -ti tcp:$PORT | xargs kill 2>/dev/null || true
(npx vite preview --outDir "$DIST" --port $PORT --strictPort --host 127.0.0.1 >/dev/null 2>&1 &)
sleep 2
mkdir -p "$HERE/out"
cd "$HERE/out"
node ../cdp.mjs "http://127.0.0.1:$PORT/?stats" desktop $TAG $SHOTS
node ../cdp.mjs "http://127.0.0.1:$PORT/?stats" mobile $TAG $SHOTS
lsof -ti tcp:$PORT | xargs kill 2>/dev/null || true
