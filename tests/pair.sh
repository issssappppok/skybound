#!/bin/bash
# tests/pair.sh name WxH@dpr 'js' ['js' ...]: the same views twice, side by side -> lab/out/<name>.jpg. Left: file FA at quality QA. Right: the current build at quality QB (phone)
cd "$(dirname "$0")/.."; n=$1; sz=$2; shift 2; (TH=2 TOUCH=1 FILE=${FA:-dist/index.html} timeout ${T:-110} node tests/look.mjs ${QA:-low} $n.a $sz "$@" > lab/out/$n.a.log 2>&1) & (TH=2 TOUCH=1 timeout ${T:-110} node tests/look.mjs ${QB:-phone} $n.b $sz "$@" > lab/out/$n.b.log 2>&1) & wait
cut -c1-900 lab/out/$n.a.log | tail -${L:-6}; echo ---; cut -c1-1500 lab/out/$n.b.log | tail -${L:-12}; k=0; f=(); while [ $k -lt $# ]; do f+=(lab/out/$n.a_$k.png lab/out/$n.b_$k.png); k=$((k+1)); done; python3 tests/sheet.py lab/out/$n.jpg 2 ${SW:-900} ${f[@]}
