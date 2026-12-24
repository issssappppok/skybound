#!/bin/bash
# On a Mac: opens the disk image as a player would, takes a picture of its window, copies the app, checks its signature, starts it and flies.
# bash desktop/check/mac.sh Skybound-Mac.dmg folder-for-pictures
set -euo pipefail; dmg=$1; mkdir -p "$2"; out=$(cd "$2" && pwd); tmp=$(mktemp -d)
hdiutil verify -quiet "$dmg"; hdiutil attach -quiet -readonly "$dmg"; ls -la /Volumes/Skybound; GetFileInfo -a /Volumes/Skybound || true # C: the disk shows its own icon
(open /Volumes/Skybound; sleep 8; screencapture -x "$out/disk.png"; osascript -e 'tell application "Finder" to close every window') || echo 'no picture of the disk window'
cp -R /Volumes/Skybound/Skybound.app "$tmp/"; hdiutil detach -quiet /Volumes/Skybound || true
app="$tmp/Skybound.app"; codesign --verify --deep --strict --verbose=1 "$app"; lipo -archs "$app/Contents/MacOS/Skybound"; spctl --assess --verbose=2 "$app" || echo "(expected: the app has no developer certificate)"; sw_vers; uname -m; system_profiler SPDisplaysDataType | grep -i 'chipset\|metal' || true
"$app/Contents/MacOS/Skybound" "--smoke=$out" --enable-unsafe-swiftshader
