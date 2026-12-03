#!/bin/bash
# Render a composition in chunks (resumable; a stalled tab only costs one chunk retry), then concat + mux the mix.
# usage: scripts/render_chunks.sh <Comp> <outdir> <total_frames> <mix.wav> [chunk=200]
set -u
COMP=$1; OUT=$2; TOTAL=$3; MIX=$4; CH=${5:-200}
BROWSER=${CHROME:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}
mkdir -p "$OUT/chunks"
for ((a=0; a<TOTAL; a+=CH)); do
  b=$((a+CH-1)); ((b>=TOTAL)) && b=$((TOTAL-1))
  f=$(printf "%s/chunks/c%05d.mp4" "$OUT" $a)
  [ -s "$f" ] && continue
  for try in 1 2 3; do
    npx remotion render src/index.ts "$COMP" "$f" --frames=$a-$b --concurrency=4 --gl=angle --browser-executable="$BROWSER" \
      --codec h264 --crf 17 --muted --timeout=180000 >> "$OUT/render.log" 2>&1 && break
    echo "chunk $a try $try failed" >> "$OUT/render.log"; rm -f "$f"
  done
  [ -s "$f" ] || { echo "FAILED chunk $a"; exit 1; }
  echo "done $a-$b"
done
ls "$OUT"/chunks/c*.mp4 | sed "s#^#file '$PWD/#; s#\$#'#" > "$OUT/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$OUT/list.txt" -c copy "$OUT/video_silent.mp4"
ffmpeg -v error -y -i "$OUT/video_silent.mp4" -i "$MIX" -map 0:v:0 -map 1:a:0 -c:v copy -af apad -c:a aac -b:a 192k -t "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/video_silent.mp4")" "$OUT/final.mp4"
echo "FINAL $OUT/final.mp4"
