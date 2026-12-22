#!/bin/sh
# Makes the whole kit again, in place. Set OUT to write somewhere else.
# Needs this repo with its packages installed, rsvg-convert and ffmpeg.
# inputs/ has the two moving SVGs, and the site pictures the guide shows.
set -e
cd "$(dirname "$0")"
export SCH=gold
for f in 1-logos 2-icons 3-social 4-posts 5-backgrounds 6-print 7-motion 7b-gif 8-colour 9-overview 10-guide; do
    echo "$f"
    node "$f.mjs"
done
rm -rf frames
