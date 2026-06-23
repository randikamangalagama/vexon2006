; ─────────────────────────────────────────────────────────────────────────────
; Vexon Studio Management System — NSIS Installer Script
; Professional MUI2 installer with custom branding
; ─────────────────────────────────────────────────────────────────────────────

!include "MUI2.nsh"
!include "FileFunc.nsh"

; ── General ──────────────────────────────────────────────────────────────────
Name "Vexon Studio"
OutFile "release\Vexon Studio Setup 2.1.0.exe"
Unicode True
InstallDir "$PROGRAMFILES64\Vexon Studio"
InstallDirRegKey HKLM "Software\Vexon Studios\Vexon Studio" "InstallPath"
RequestExecutionLevel admin
SetCompressor /SOLID zlib

; ── MUI2 Appearance ──────────────────────────────────────────────────────────
!define MUI_ABORTWARNING
!define MUI_ABORTWARNING_TEXT "Are you sure you want to quit the Vexon Studio setup?"

; Icons
!define MUI_ICON   "build\icon.ico"
!define MUI_UNICON "build\icon.ico"

; Sidebar bitmaps (shown on Welcome and Finish pages — 164×314 px recommended)
!define MUI_WELCOMEFINISHPAGE_BITMAP   "build\sidebar.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "build\sidebar.bmp"

; Header bitmap (shown on all interior pages — 150×57 px recommended)
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP         "build\header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP       "build\header.bmp"
!define MUI_HEADERIMAGE_RIGHT

; ── Welcome Page ─────────────────────────────────────────────────────────────
!define MUI_WELCOMEPAGE_TITLE       "Welcome to Vexon Studio Setup"
!define MUI_WELCOMEPAGE_TEXT        "This wizard will guide you through the installation of Vexon Studio Management System.$\r$\n$\r$\nVexon Studio is a professional offline management system for photography and videography studios. Your data is stored locally — no internet connection required.$\r$\n$\r$\nClick Next to continue."

; ── Finish Page ──────────────────────────────────────────────────────────────
!define MUI_FINISHPAGE_RUN           "$INSTDIR\Vexon Studio.exe"
!define MUI_FINISHPAGE_RUN_TEXT      "Launch Vexon Studio"
!define MUI_FINISHPAGE_SHOWREADME    ""
!define MUI_FINISHPAGE_TITLE        "Installation Complete"
!define MUI_FINISHPAGE_TEXT         "Vexon Studio has been successfully installed on your computer.$\r$\n$\r$\nShortcuts have been created on your Desktop and in the Start Menu.$\r$\n$\r$\nClick Finish to close this wizard."

; ── Directory Page ───────────────────────────────────────────────────────────
!define MUI_DIRECTORYPAGE_TEXT_TOP  "Setup will install Vexon Studio in the following folder. To install in a different folder, click Browse and select another folder. Click Next to continue."

; ── Installer Pages ──────────────────────────────────────────────────────────
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

; ── Uninstaller Pages ────────────────────────────────────────────────────────
!insertmacro MUI_UNPAGE_WELCOME
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH

; ── Language ─────────────────────────────────────────────────────────────────
!insertmacro MUI_LANGUAGE "English"

; ── Version Information ──────────────────────────────────────────────────────
VIProductVersion "2.1.0.0"
VIAddVersionKey /LANG=${LANG_ENGLISH} "ProductName"      "Vexon Studio"
VIAddVersionKey /LANG=${LANG_ENGLISH} "CompanyName"      "Vexon Studios"
VIAddVersionKey /LANG=${LANG_ENGLISH} "FileDescription"  "Vexon Studio Management System Installer"
VIAddVersionKey /LANG=${LANG_ENGLISH} "FileVersion"      "2.1.0.0"
VIAddVersionKey /LANG=${LANG_ENGLISH} "ProductVersion"   "2.1.0.0"
VIAddVersionKey /LANG=${LANG_ENGLISH} "LegalCopyright"   "Copyright © 2026 Vexon Studios"

; ── Install Section ──────────────────────────────────────────────────────────
Section "Vexon Studio" SecMain

  SectionIn RO   ; required section — cannot be deselected

  SetOutPath "$INSTDIR"
  SetOverwrite on

  ; ── Application files (from win-unpacked) ──────────────────────────────────
  File "release\win-unpacked\Vexon Studio.exe"
  File "release\win-unpacked\chrome_100_percent.pak"
  File "release\win-unpacked\chrome_200_percent.pak"
  File "release\win-unpacked\d3dcompiler_47.dll"
  File "release\win-unpacked\ffmpeg.dll"
  File "release\win-unpacked\icudtl.dat"
  File "release\win-unpacked\libEGL.dll"
  File "release\win-unpacked\libGLESv2.dll"
  File "release\win-unpacked\LICENSE.electron.txt"
  File "release\win-unpacked\LICENSES.chromium.html"
  File "release\win-unpacked\resources.pak"
  File "release\win-unpacked\snapshot_blob.bin"
  File "release\win-unpacked\v8_context_snapshot.bin"
  File "release\win-unpacked\vk_swiftshader.dll"
  File "release\win-unpacked\vk_swiftshader_icd.json"
  File "release\win-unpacked\vulkan-1.dll"

  ; ── Subdirectories ─────────────────────────────────────────────────────────
  SetOutPath "$INSTDIR\locales"
  File "release\win-unpacked\locales\*.*"

  SetOutPath "$INSTDIR\resources"
  File /r "release\win-unpacked\resources\*.*"

  SetOutPath "$INSTDIR"

  ; ── Desktop shortcut ───────────────────────────────────────────────────────
  CreateShortCut "$DESKTOP\Vexon Studio.lnk" \
    "$INSTDIR\Vexon Studio.exe" "" \
    "$INSTDIR\Vexon Studio.exe" 0 \
    SW_SHOWNORMAL "" "Vexon Studio Management System"

  ; ── Start Menu shortcuts ───────────────────────────────────────────────────
  CreateDirectory "$SMPROGRAMS\Vexon Studios"
  CreateShortCut "$SMPROGRAMS\Vexon Studios\Vexon Studio.lnk" \
    "$INSTDIR\Vexon Studio.exe" "" \
    "$INSTDIR\Vexon Studio.exe" 0 \
    SW_SHOWNORMAL "" "Vexon Studio Management System"
  CreateShortCut "$SMPROGRAMS\Vexon Studios\Uninstall Vexon Studio.lnk" \
    "$INSTDIR\Uninstall.exe" "" \
    "$INSTDIR\Uninstall.exe" 0

  ; ── Write uninstaller ──────────────────────────────────────────────────────
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; ── Register in Add/Remove Programs ───────────────────────────────────────
  WriteRegStr HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "DisplayName" "Vexon Studio"
  WriteRegStr HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegStr HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "Publisher" "Vexon Studios"
  WriteRegStr HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "DisplayVersion" "2.1.0"
  WriteRegStr HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "DisplayIcon" "$INSTDIR\Vexon Studio.exe"
  WriteRegStr HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "URLInfoAbout" "https://vexonstudios.com"
  WriteRegDWORD HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "NoModify" 1
  WriteRegDWORD HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "NoRepair" 1

  ; Estimated install size
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio" \
    "EstimatedSize" "$0"

  ; Store install path
  WriteRegStr HKLM \
    "Software\Vexon Studios\Vexon Studio" \
    "InstallPath" "$INSTDIR"

SectionEnd

; ── Uninstall Section ────────────────────────────────────────────────────────
Section "Uninstall"

  ; Remove shortcuts
  Delete "$DESKTOP\Vexon Studio.lnk"
  Delete "$SMPROGRAMS\Vexon Studios\Vexon Studio.lnk"
  Delete "$SMPROGRAMS\Vexon Studios\Uninstall Vexon Studio.lnk"
  RMDir  "$SMPROGRAMS\Vexon Studios"

  ; Remove application files
  Delete "$INSTDIR\Vexon Studio.exe"
  Delete "$INSTDIR\chrome_100_percent.pak"
  Delete "$INSTDIR\chrome_200_percent.pak"
  Delete "$INSTDIR\d3dcompiler_47.dll"
  Delete "$INSTDIR\ffmpeg.dll"
  Delete "$INSTDIR\icudtl.dat"
  Delete "$INSTDIR\libEGL.dll"
  Delete "$INSTDIR\libGLESv2.dll"
  Delete "$INSTDIR\LICENSE.electron.txt"
  Delete "$INSTDIR\LICENSES.chromium.html"
  Delete "$INSTDIR\resources.pak"
  Delete "$INSTDIR\snapshot_blob.bin"
  Delete "$INSTDIR\v8_context_snapshot.bin"
  Delete "$INSTDIR\vk_swiftshader.dll"
  Delete "$INSTDIR\vk_swiftshader_icd.json"
  Delete "$INSTDIR\vulkan-1.dll"
  Delete "$INSTDIR\Uninstall.exe"

  ; Remove subdirectories
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\resources"
  RMDir    "$INSTDIR"

  ; Remove registry entries
  DeleteRegKey HKLM \
    "Software\Microsoft\Windows\CurrentVersion\Uninstall\VexonStudio"
  DeleteRegKey HKLM \
    "Software\Vexon Studios\Vexon Studio"
  DeleteRegKey /ifempty HKLM "Software\Vexon Studios"

SectionEnd
