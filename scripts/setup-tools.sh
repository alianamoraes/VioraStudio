#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p bin

if [ ! -x bin/yt-dlp ]; then
  echo "baixando yt-dlp..."
  curl -sL --max-time 240 -o bin/yt-dlp.tmp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux
  chmod +x bin/yt-dlp.tmp
  mv bin/yt-dlp.tmp bin/yt-dlp
fi

if [ ! -x bin/ffmpeg ] || [ ! -x bin/ffprobe ]; then
  echo "baixando ffmpeg estático..."
  tmp=$(mktemp -d)
  curl -sL --max-time 300 -o "$tmp/ffmpeg.tar.xz" https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz
  tar -xf "$tmp/ffmpeg.tar.xz" -C "$tmp"
  cp "$tmp"/ffmpeg-*-static/ffmpeg "$tmp"/ffmpeg-*-static/ffprobe bin/
  chmod +x bin/ffmpeg bin/ffprobe
  rm -rf "$tmp"
fi

echo "ferramentas prontas"