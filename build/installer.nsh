; Extra installer steps, included by electron-builder (package.json → build.nsis.include).

; When the installer opens FieldLogger at the end, launch the exe directly. By default it opens
; the Start menu shortcut, which Windows sometimes can't find yet right after it was re-created
; ("Windows cannot find ...\FieldLogger.lnk").
!macro customInstall
  StrCpy $launchLink "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
!macroend
