#!/bin/bash
# phone screens in both orientations at once: bash tests/phone.sh name 'js' 'js' ... -> lab/out/<name>.jpg (landscape) and <name>p.jpg (portrait). env L=844x390 P=390x844
cd "$(dirname "$0")/.."; n=$1; shift; L=${L:-844x390}; P=${P:-390x844}; k=$#
(TH=2 TOUCH=1 UI=1 timeout ${T:-75} node tests/look.mjs phone ${n}L $L@2 "$@" 2>&1 | grep -v "^start\|^[0-9]* [0-9]* ms" ) & [ -z "$NOP" ] && (TH=2 TOUCH=1 UI=1 timeout ${T:-75} node tests/look.mjs phone ${n}P $P@2 "$@" 2>&1 | grep -v "^start\|^[0-9]* [0-9]* ms") & wait
a=(); b=(); for ((i=0;i<k;i++)); do a+=(lab/out/${n}L_$i.png); b+=(lab/out/${n}P_$i.png); done; python3 tests/sheet.py lab/out/$n.jpg 2 1000 ${a[@]}; [ -z "$NOP" ] && python3 tests/sheet.py lab/out/${n}p.jpg $((k<5?k:5)) 440 ${b[@]}; exit 0
