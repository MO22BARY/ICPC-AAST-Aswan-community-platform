#!/usr/bin/env bash
# Shoots the ten medals with Bloodshot: the stills, the loops, and a white silhouette of each.
#   scripts/stickers/shoot.sh <the built `medals` program> <an empty output folder>
set -euo pipefail
film=$(realpath "$1"); out=$2
shoot() { "$film" --stills "$out/$1" --at "$2" --set spp="$3" --set matte="$4" --size "$5x$5"; }

firsts=$(seq -s, -f 'f%g' 0 36 324)
shoot still "$firsts" 160 0 512
shoot stillm "$firsts" 64 1 512
for medal in $(seq 0 9); do
  frames=$(seq -s, -f 'f%g' $((medal * 36)) $((medal * 36 + 35)))
  shoot "loop$medal" "$frames" 64 0 352
  shoot "loopm$medal" "$frames" 32 1 352
done
