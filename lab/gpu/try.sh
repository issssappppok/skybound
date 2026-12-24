#!/bin/bash
# which graphics options give WebGL 2 on this Mac
cd "$(dirname "$0")"; sw_vers -productVersion; uname -m; npm init -y > /dev/null; npm install --silent electron@45.8.2; node node_modules/electron/install.js || true; E=node_modules/electron/dist/Electron.app/Contents/MacOS/Electron; ls node_modules/electron/dist | head -3
try() { echo "== $(date +%T) ${*:-nothing}"; perl -e 'alarm shift; exec @ARGV' 26 "$E" main.js "$@" > out.txt 2> err.txt; grep RESULT out.txt || tail -2 err.txt | cut -c1-300; }
try; try --use-angle=metal --ignore-gpu-blocklist; try --use-angle=gl; try --use-angle=gl --ignore-gpu-blocklist --disable-gpu-sandbox; try --disable-gpu-sandbox; try --in-process-gpu
export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1; date +%T; perl -e 'alarm shift; exec @ARGV' 150 brew install vulkan-loader > brew.txt 2>&1; tail -3 brew.txt; date +%T; ls -la "$(brew --prefix)"/lib/libvulkan* | cut -c1-160
echo '--- with a Vulkan loader'; try --use-angle=swiftshader --enable-unsafe-swiftshader; try --use-angle=swiftshader --enable-unsafe-swiftshader --disable-gpu-sandbox; tail -4 err.txt | cut -c1-300
export DYLD_FALLBACK_LIBRARY_PATH="$(brew --prefix)/lib:/usr/local/lib:/usr/lib"; try --use-angle=swiftshader --enable-unsafe-swiftshader --disable-gpu-sandbox --in-process-gpu; tail -4 err.txt | cut -c1-300; true
