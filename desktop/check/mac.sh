#!/bin/bash
# On a Mac: opens the disk image as a player would, takes a picture of its window, copies the app, checks its signature, starts it and flies.
# bash desktop/check/mac.sh Skybound-Mac.dmg folder-for-pictures [soft]
# soft: for a rented Mac with an Intel processor. It has no graphics card, and the engine lacks the small library it needs to draw in software. The copy under test borrows that library from Google's Chrome of the same version.
set -euo pipefail; dmg=$1; mkdir -p "$2"; out=$(cd "$2" && pwd); tmp=$(mktemp -d)
hdiutil verify -quiet "$dmg"; hdiutil attach -quiet -readonly "$dmg"; ls -la /Volumes/Skybound; GetFileInfo -a /Volumes/Skybound || true # C: the disk shows its own icon
(open /Volumes/Skybound; sleep 8; screencapture -x "$out/disk.png"; osascript -e 'tell application "Finder" to close every window') || echo 'no picture of the disk window'
cp -R /Volumes/Skybound/Skybound.app "$tmp/"; hdiutil detach -quiet /Volumes/Skybound || true
app="$tmp/Skybound.app"; codesign --verify --deep --strict --verbose=1 "$app"; lipo -archs "$app/Contents/MacOS/Skybound"; spctl --assess --verbose=2 "$app" || echo "(expected: the app has no developer certificate)"; sw_vers; uname -m; system_profiler SPDisplaysDataType | grep -i 'chipset\|metal' || true
opt=(); if [ "${3:-}" = soft ]; then
  curl -fsSL -o "$tmp/chrome.zip" https://storage.googleapis.com/chrome-for-testing-public/156.0.8078.159/mac-x64/chrome-headless-shell-mac-x64.zip
  unzip -qj "$tmp/chrome.zip" '*/libvulkan.dylib' -d "$tmp"; echo "5352d0278c2527dafa47130ae7d3d9408cff2c2d60484614a906d7828d59cc4a  $tmp/libvulkan.dylib" | shasum -a 256 -c -
  cp "$tmp/libvulkan.dylib" "$app/Contents/Frameworks/Electron Framework.framework/Versions/A/Libraries/"; opt=(--use-angle=swiftshader --disable-gpu-watchdog); export SMOKE_MAX=1800 # it takes some minutes
fi
"$app/Contents/MacOS/Skybound" "--smoke=$out" --enable-unsafe-swiftshader ${opt[@]+"${opt[@]}"}
