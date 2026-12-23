#!/usr/bin/env bash
# Exports the .sculta solids to GLB. Needs Sculta: npm install sculta-3d in any folder, then
#   bash tools/models/build-sculta.sh <that folder> [names...]
set -u
src="$(cd "$(dirname "$0")/sculta" && pwd)"; tool="$1"; shift
cd "$tool" && mkdir -p out src
names=("$@"); [ $# -eq 0 ] && for f in "$src"/*.sculta; do names+=("$(basename "$f" .sculta)"); done
one() { cat "$1/lib.txt" "$1/$2.sculta" > "src/$2.sculta"; rm -f "out/$2.glb"; npx sculta-3d eval --scene --view iso --out "out/$2.glb" --render "out/$2.png" "src/$2.sculta" > "out/$2.log" 2>&1; [ -f "out/$2.glb" ] && echo "ok  $2" || echo "BAD $2 $(head -c 260 "out/$2.log")"; }
export -f one
printf '%s\n' "${names[@]}" | xargs -P 4 -I{} bash -c 'one "$0" "{}"' "$src"
