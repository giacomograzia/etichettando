; Installer per Windows, senza permessi di amministratore. Si compila con strumenti/windows/installer.sh.
Unicode true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
!include WinVer.nsh
!include x64.nsh
!include FileFunc.nsh
!define CHIAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\Etichettando"
Name "Etichettando"
OutFile "${USCITA}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Etichettando"
!define MUI_ICON "${ICONA}"
!define MUI_UNICON "${ICONA}"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION Avvia
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Italian"
LangString APERTO ${LANG_ENGLISH} "Etichettando is running. Close its window in the taskbar, then click Retry."
LangString APERTO ${LANG_ITALIAN} "Etichettando è aperto. Chiudi la sua finestra nella barra delle applicazioni, poi premi Riprova."
LangString SISTEMA ${LANG_ENGLISH} "Etichettando needs 64-bit Windows 10 or later."
LangString SISTEMA ${LANG_ITALIAN} "Etichettando richiede Windows 10 o successivo a 64 bit."

; node.exe non è scrivibile finché il programma è in funzione. Un aggiornamento silenzioso aspetta fino a 30 secondi che si chiuda.
!macro CHIUSO
  StrCpy $1 0
  ${DoWhile} ${FileExists} "$INSTDIR\node.exe"
    ClearErrors
    FileOpen $0 "$INSTDIR\node.exe" a
    ${IfNot} ${Errors}
      FileClose $0
      ${ExitDo}
    ${EndIf}
    ${If} ${Silent}
    ${AndIf} $1 < 60
      IntOp $1 $1 + 1
      Sleep 500
      ${Continue}
    ${EndIf}
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(APERTO)" /SD IDCANCEL IDRETRY +2
    Abort
  ${Loop}
!macroend

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "$(SISTEMA)" /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Function Avvia
  ExecShell "" "$SMPROGRAMS\Etichettando.lnk" "" SW_SHOWMINIMIZED
FunctionEnd

Section
  !insertmacro CHIUSO
  RMDir /r "$INSTDIR\programma"
  SetOutPath "$INSTDIR"
  File /r "${FILE}/*"
  ; Una finestra ridotta a icona: chiuderla chiude il programma.
  CreateShortcut "$SMPROGRAMS\Etichettando.lnk" "$INSTDIR\node.exe" '"$INSTDIR\programma\server.js" --installata --open' "$INSTDIR\icona.ico" 0 SW_SHOWMINIMIZED
  CreateShortcut "$DESKTOP\Etichettando.lnk" "$INSTDIR\node.exe" '"$INSTDIR\programma\server.js" --installata --open' "$INSTDIR\icona.ico" 0 SW_SHOWMINIMIZED
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${CHIAVE}" "DisplayName" "Etichettando"
  WriteRegStr HKCU "${CHIAVE}" "DisplayVersion" "${VERSIONE}"
  WriteRegStr HKCU "${CHIAVE}" "DisplayIcon" "$INSTDIR\icona.ico"
  WriteRegStr HKCU "${CHIAVE}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${CHIAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CHIAVE}" "NoRepair" 1
  ; /AGGIORNA: lanciato da aggiorna.js. Riapre il programma senza un'altra scheda, perché l'editor è già aperto nel browser.
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/AGGIORNA" $R1
  ${IfNot} ${Errors}
    ExecShell "" "$INSTDIR\node.exe" '"$INSTDIR\programma\server.js" --installata' SW_SHOWMINIMIZED
  ${EndIf}
SectionEnd

; I design e il collegamento della stampante, in %APPDATA%\Etichettando, restano.
Section Uninstall
  !insertmacro CHIUSO
  RMDir /r "$INSTDIR\programma"
  Delete "$INSTDIR\node.exe"
  Delete "$INSTDIR\icona.ico"
  Delete "$INSTDIR\LICENSE-Node.js.txt"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Etichettando.lnk"
  Delete "$DESKTOP\Etichettando.lnk"
  DeleteRegKey HKCU "${CHIAVE}"
SectionEnd
