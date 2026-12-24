#!/bin/bash
# does the window of the disk image show its picture?
set -uo pipefail; here=$(cd "$(dirname "$0")" && pwd); art="$here/../desktop/art"
look() { osascript -e 'tell application "Finder"' -e 'open disk "Skybound"' -e 'delay 4' -e 'activate' -e 'set b to bounds of container window of disk "Skybound"' -e 'return ((item 1 of b) as text) & " " & ((item 2 of b) as text) & " " & ((item 4 of b) as text)' -e 'end tell' > /tmp/b.txt; read -r l t b < /tmp/b.txt; screencapture -x /tmp/s.png; echo "$1: $(python3 "$here/seen.py" /tmp/s.png "$art/disk.png" "$l" $((b-400)))"; osascript -e 'tell application "Finder" to close every window'; }
hdiutil attach -quiet -readonly "$1"; look "the packed disk image"; hdiutil detach -quiet /Volumes/Skybound
rm -rf /tmp/v; mkdir -p /tmp/v/.background /tmp/v/Skybound.app; cp "$art/disk.tiff" /tmp/v/.background/; ln -s /Applications /tmp/v/Applications; hdiutil create -quiet -volname Skybound -srcfolder /tmp/v -fs HFS+ -format UDRW -size 20m -ov /tmp/v.dmg; hdiutil attach -quiet -readwrite -noautoopen /tmp/v.dmg
osascript <<'A'
tell application "Finder"
  tell disk "Skybound"
    open
    delay 1
    set current view of container window to icon view
    set toolbar visible of container window to false
    set statusbar visible of container window to false
    set the bounds of container window to {240, 160, 880, 588}
    set o to the icon view options of container window
    set arrangement of o to not arranged
    set icon size of o to 128
    set background picture of o to file ".background:disk.tiff"
    set position of item "Skybound.app" to {170, 190}
    set position of item "Applications" to {470, 190}
    update without registering applications
    delay 3
    close
  end tell
end tell
A
look "set by Finder itself"; sync; sleep 2; python3 -m venv /tmp/venv && /tmp/venv/bin/pip -q install ds-store mac-alias 2>&1 | grep -v notice; /tmp/venv/bin/python - <<'EOP'
from ds_store import DSStore
from mac_alias import Alias, Bookmark
with DSStore.open('/Volumes/Skybound/.DS_Store','r') as d:
    for e in d:
        v=e.value
        if e.code==b'icvp': v={k:(x if not isinstance(x,(bytes,bytearray)) else f'{len(x)} bytes') for k,x in v.items()}; print('   alias:',repr(Alias.from_bytes(e.value['backgroundImageAlias']))[:900])
        if e.code==b'pBBk': print('   bookmark:',repr(v if not isinstance(v,(bytes,bytearray)) else Bookmark.from_bytes(v))[:2500]); v='...'
        print(e.filename,e.code,str(v)[:300])
EOP
hdiutil detach -quiet /Volumes/Skybound; true
