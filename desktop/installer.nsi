; Windows installer: one click, no administrator needed, installs for the current user
Unicode true
ManifestDPIAware true
RequestExecutionLevel user
!ifdef FAST
SetCompressor zlib
!else
SetCompressor /SOLID lzma
!endif
!include MUI2.nsh
!include FileFunc.nsh
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Skybound"
Name "Skybound"
OutFile "${TO}"
InstallDir "$LOCALAPPDATA\Programs\Skybound"
BrandingText "Skybound ${VERSION}"
ShowInstDetails nevershow
ShowUninstDetails nevershow
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "Skybound"
VIAddVersionKey FileDescription "Skybound flight simulator setup"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey ProductVersion "${VERSION}"
VIAddVersionKey CompanyName "Skybound"
VIAddVersionKey LegalCopyright "Skybound flight simulator"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_FINISHPAGE_TITLE "Skybound is ready"
!define MUI_FINISHPAGE_TEXT "You will find it on your desktop and in the Start menu. It works without the internet."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Skybound.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Start Skybound now"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; a running game keeps its files locked, so ask to close it first
!macro CLOSED un
Function ${un}Closed
  IfFileExists "$INSTDIR\Skybound.exe" 0 free
  again:
  ClearErrors
  FileOpen $0 "$INSTDIR\Skybound.exe" a
  IfErrors 0 shut
  IfSilent stop
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Skybound is still running. Close it, then choose Retry." IDRETRY again
  stop:
  SetErrorLevel 2
  Quit
  shut:
  FileClose $0
  free:
FunctionEnd
!macroend
!insertmacro CLOSED ""
!insertmacro CLOSED "un."

Section
  Call Closed
  SetOutPath "$INSTDIR"
  ; an older version goes first, so nothing of it stays behind; flights and career are kept elsewhere
  IfFileExists "$INSTDIR\Skybound.exe" 0 new
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  new:
  File /r "${FROM}/*.*"
  WriteUninstaller "$INSTDIR\Uninstall Skybound.exe"
  CreateShortCut "$SMPROGRAMS\Skybound.lnk" "$INSTDIR\Skybound.exe"
  CreateShortCut "$DESKTOP\Skybound.lnk" "$INSTDIR\Skybound.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Skybound"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Skybound.exe"
  WriteRegStr HKCU "${KEY}" "Publisher" "Skybound"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall Skybound.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall Skybound.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${KB}
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd

Section Uninstall
  Call un.Closed
  Delete "$DESKTOP\Skybound.lnk"
  Delete "$SMPROGRAMS\Skybound.lnk"
  ; only what the installer put there, one by one; the folder itself goes if nothing else is in it
  !include "${LIST}"
  Delete "$INSTDIR\Uninstall Skybound.exe"
  SetOutPath "$TEMP"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
  IfSilent keep
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Delete your saved flight, career and settings as well?" IDNO keep
  RMDir /r "$APPDATA\Skybound"
  keep:
SectionEnd
