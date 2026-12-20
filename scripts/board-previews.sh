#!/bin/sh
# Web previews for the board picker. The actual board keeps the full PNG.
set -eu
cd "$(dirname "$0")/.."
dest=assets/boards/web
mkdir -p "$dest"
for name in rotterdam zwolle-speelweg-v6; do
  for size in 640 1024; do
    tmp=$(mktemp)
    cwebp -quiet -q 87 -m 6 -resize "$size" 0 "assets/boards/$name.png" -o "$tmp"
    hash=$(shasum -a 256 "$tmp" | cut -c1-16)
    install -m 644 "$tmp" "$dest/$name-$size.$hash.webp"
    rm "$tmp"
  done
done
