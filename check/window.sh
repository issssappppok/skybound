#!/bin/bash
# what Finder knows about the window of the disk image
set -uo pipefail; hdiutil attach -quiet -readonly "$1"; cat > /tmp/w.applescript <<'A'
tell application "Finder"
  tell disk "Skybound"
    open
    delay 3
    set w to container window
    set o to icon view options of w
    set AppleScript's text item delimiters to " "
    set r to "window " & ((bounds of w) as text) & linefeed & "view " & ((current view of w) as text) & linefeed & "icon size " & ((icon size of o) as text) & linefeed & "arranged " & ((arrangement of o) as text) & linefeed & "text size " & ((text size of o) as text)
    try
      set r to r & linefeed & "toolbar " & ((toolbar visible of w) as text) & linefeed & "status bar " & ((statusbar visible of w) as text)
    end try
    try
      set r to r & linefeed & "background picture " & ((background picture of o) as text)
    on error e
      set r to r & linefeed & "background picture: " & e
    end try
    try
      set r to r & linefeed & "background colour " & ((background color of o) as text)
    end try
    repeat with i in (get items)
      set r to r & linefeed & "item " & (name of i) & " at " & ((position of i) as text)
    end repeat
  end tell
end tell
return r
A
osascript /tmp/w.applescript; GetFileInfo -a /Volumes/Skybound; ls -la@ /Volumes/Skybound/.background; screencapture -x /tmp/s.png && sips -g pixelWidth -g pixelHeight /tmp/s.png | tail -2; hdiutil detach -quiet /Volumes/Skybound || true
