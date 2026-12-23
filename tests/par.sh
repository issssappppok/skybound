#!/bin/bash
# tests/par.sh name WxH 'scenesA' 'scenesB' : two browsers at the same time, one contact sheet
cd "$(dirname "$0")/.."; n=$1; w=${2%x*}; h=${2#*x}
(Q=${Q:-high} TH=2 timeout ${T:-170} node tests/play.mjs $3 $w $h > lab/out/$n.a.log 2>&1) & (Q=${Q:-high} TH=2 timeout ${T:-170} node tests/play.mjs $4 $w $h > lab/out/$n.b.log 2>&1) & wait
for f in a b; do sort lab/out/$n.$f.log | uniq -c | sort -rn | cut -c1-600 | head -14; done
python3 tests/sheet.py lab/out/$n.jpg ${C:-2} 1000 $(for s in ${3//,/ } ${4//,/ }; do [ -f lab/out/p_$s.png ] && echo lab/out/p_$s.png; done)
