#!/bin/sh
# Export the site's existing vector mark for install surfaces. Requires Inkscape and ImageMagick.
set -eu
cd "$(dirname "$0")/../frontend"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
render() {
  inkscape "$1" --export-width="$2" --export-height="$2" --export-filename="$work/render.png"
  convert "$work/render.png" -strip "$3"
}
# Regular desktop launchers, web tabs and the standard manifest entries.
render mark.svg 512 icon.png
render mark.svg 192 icon-small.png
for size in 16 32 48; do
  render mark.svg "$size" "$work/tab-$size.png"
done
convert "$work/tab-16.png" "$work/tab-32.png" "$work/tab-48.png" favicon.ico
cp "$work/tab-32.png" favicon-32.png

# The phone supplies the corner shape. Give it an opaque, edge-to-edge background.
sed 's/ rx="13"//' mark.svg > "$work/full.svg"
render "$work/full.svg" 180 apple-touch-icon.png
# Maintain the old logo URL for bookmarks and existing links.
render "$work/full.svg" 512 bb2025.png

# Fit both paths within Android's 40% safe radius, with the jade field left full size.
sed -e '0,/<path/s//<g transform="translate(23 22) scale(.86) translate(-22 -22)"><path/' \
    -e 's|</svg>|</g></svg>|' "$work/full.svg" > "$work/adaptive.svg"
render "$work/adaptive.svg" 192 maskable-192.png
render "$work/adaptive.svg" 512 maskable-512.png
