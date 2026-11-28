; FEAT-058: registra o Glove como navegador no Windows, para ele aparecer em
; Configurações > Aplicativos padrão e receber os links http(s) de outros aplicativos.
; O usuário escolhe se ele vira o padrão; o instalador não muda isso sozinho.
!define GLOVE_CLIENT "Software\Clients\StartMenuInternet\GloveBrowser"
!define GLOVE_URL_CLASS "Software\Classes\GloveBrowserURL"

!macro customInstall
  WriteRegStr SHCTX "${GLOVE_URL_CLASS}" "" "Glove Browser URL"
  WriteRegStr SHCTX "${GLOVE_URL_CLASS}" "URL Protocol" ""
  WriteRegStr SHCTX "${GLOVE_URL_CLASS}\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  ; O `--` encerra as opções do Chromium: o que vier no link nunca vira opção da linha de
  ; comando, mesmo que outro programa passe aspas e espaços nele (Fase 11, FEAT-068).
  WriteRegStr SHCTX "${GLOVE_URL_CLASS}\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" -- "%1"'

  WriteRegStr SHCTX "${GLOVE_CLIENT}" "" "Glove Browser"
  WriteRegStr SHCTX "${GLOVE_CLIENT}\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr SHCTX "${GLOVE_CLIENT}\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
  WriteRegStr SHCTX "${GLOVE_CLIENT}\Capabilities" "ApplicationName" "Glove Browser"
  WriteRegStr SHCTX "${GLOVE_CLIENT}\Capabilities" "ApplicationDescription" "Navegador leve, com bloqueio de anúncios e rastreadores"
  WriteRegStr SHCTX "${GLOVE_CLIENT}\Capabilities\URLAssociations" "http" "GloveBrowserURL"
  WriteRegStr SHCTX "${GLOVE_CLIENT}\Capabilities\URLAssociations" "https" "GloveBrowserURL"
  WriteRegStr SHCTX "Software\RegisteredApplications" "GloveBrowser" "${GLOVE_CLIENT}\Capabilities"
!macroend

!macro customUnInstall
  DeleteRegValue SHCTX "Software\RegisteredApplications" "GloveBrowser"
  DeleteRegKey SHCTX "${GLOVE_CLIENT}"
  DeleteRegKey SHCTX "${GLOVE_URL_CLASS}"
!macroend
