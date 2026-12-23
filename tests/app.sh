#!/bin/bash
# tests/app.sh: the app test on a virtual screen with a window manager
xvfb-run -a -s "-screen 0 1600x1000x24" bash -c 'openbox >/dev/null 2>&1 & W=$!; sleep 1; node tests/app.mjs; R=$?; kill $W; exit $R'
