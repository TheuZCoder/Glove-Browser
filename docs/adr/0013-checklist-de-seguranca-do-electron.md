# ADR-0013 — Checklist de segurança do Electron, item a item

**Status:** Proposto (revisão de 2026-11-22, FEAT-029)
**Data:** 2026-11-22
**Requisitos afetados:** RNF-SEG-09 (e RNF-SEG-01 a 07)

## Contexto
O RNF-SEG-09 pede que todo item do [checklist oficial de segurança do Electron](https://www.electronjs.org/docs/latest/tutorial/security) seja atendido ou justificado num ADR. Este ADR é essa revisão. Cada linha diz onde o item é garantido e qual teste avisa se ele quebrar.

## Revisão

| # | Item do checklist | Situação | Onde |
|---|---|---|---|
| 1 | Carregar só conteúdo seguro | ✅ | Abas usam HTTPS por padrão, e o HTTP só abre depois de um aviso (FEAT-011). Conteúdo misto fica bloqueado (`allowRunningInsecureContent: false`). A UI é local. A atualização usa HTTPS e confere o SHA-512 (FEAT-027). |
| 2 | Sem integração com Node no conteúdo remoto | ✅ | `nodeIntegration` e `nodeIntegrationInSubFrames` estão `false` em `web-preferences.ts`, com teste. |
| 3 | Isolamento de contexto | ✅ | `contextIsolation: true` na UI e em toda aba, com teste. |
| 4 | Sandbox dos processos | ✅ com ressalva | `sandbox: true` na UI, em toda aba e nos pop-ups (`overrideBrowserWindowOptions`). `app.enableSandbox()` **não** é usado: ele põe em sandbox também o serviço de rede. Onde o sandbox do Linux não existe (AppImage no Ubuntu 24.04 sem o perfil do AppArmor, contêineres), o Glove ficaria num laço de falhas em vez de abrir. |
| 5 | `setPermissionRequestHandler` | ✅ | `permission-gate.ts` decide com o diálogo do FEAT-006 e nega o resto. `session-hardening.ts` nega tudo por padrão. Agora `setDevicePermissionHandler` também nega USB, HID e serial. |
| 6 | Não desligar `webSecurity` | ✅ | `webSecurity: true` em tudo, com teste. |
| 7 | Content-Security-Policy | ✅ | A UI tem CSP estrita sem `unsafe-inline` em `script-src` no build (`config/content-security-policy.ts`, com teste). As páginas da web seguem a CSP que o próprio site define. |
| 8 | Sem `allowRunningInsecureContent` | ✅ | `false` em tudo, com teste. |
| 9 | Sem recursos experimentais | ✅ | `experimentalFeatures` nunca é ligado (o padrão é `false`). |
| 10 | Sem `enableBlinkFeatures` | ✅ | Não é usado. |
| 11 | `<webview>`: sem `allowpopups` | ✅ não se aplica | `webviewTag: false`, e `will-attach-webview` é cancelado para qualquer `WebContents` (`app-hardening.ts`). |
| 12 | `<webview>`: conferir opções | ✅ não se aplica | Mesmo motivo do item 11. |
| 13 | Limitar navegação | ✅ | A UI nunca navega (`will-navigate` é cancelado). Nas abas, `will-navigate` e `will-redirect` só deixam passar `http(s)`, e outros esquemas pedem confirmação (FEAT-012). |
| 14 | Limitar novas janelas | ✅ | A UI nega tudo. As abas só abrem pop-up com gesto do usuário (FEAT-009), sempre com as `webPreferences` do Glove. |
| 15 | `shell.openExternal` sem conteúdo não confiável | ✅ | Só para esquemas da lista do FEAT-012, com gesto do usuário e confirmação no diálogo. |
| 16 | Electron atualizado | ✅ | Electron 45.5.0 desde 2026-11-27 (lançado em 2026-11-24), a versão estável mais recente. O Dependabot abre um PR semanal só para o Electron (RNF-SEG-07). |
| 17 | Validar o remetente de toda mensagem IPC | ✅ | O roteador recusa o pedido que não vem de uma janela da UI ou que não vem do quadro principal dela, como um iframe (`isMainFrame`, nesta revisão). A entrada é validada com Valibot (ADR-0008). |
| 18 | Evitar `file://`, preferir protocolo próprio | ✅ com o FEAT-025 | A UI passa a ser servida por `glove://ui/` no FEAT-025 (PR #30), que também tira os privilégios extras do `file://`. |
| 19 | Conferir os Fuses | ✅ com o FEAT-025 | Os Fuses estão endurecidos no empacotamento (FEAT-025, RNF-SEG-06). |
| 20 | Não expor APIs do Electron a conteúdo não confiável | ✅ | O preload da UI expõe só funções tipadas em `window.glove`, nunca o `ipcRenderer`. As abas não recebem o preload da UI (RNF-SEG-02). Elas recebem scripts no mundo isolado, sem `contextBridge`: o cosmético do bloqueador (`src/preload/blocker`) e o da página (`src/preload/page`: escudo de formulário e detector de fingerprinting). Os scripts da página não os alcançam. Os canais deles (`glove-cosmetic:*`, escudo e fingerprinting) conferem forma, tamanho e endereço do que chega e, nos da página, o quadro principal. O roteador da UI recusa qualquer aba. |

## Achados corrigidos nesta revisão
- **IPC de iframe (item 17):** antes, qualquer quadro da janela da UI era aceito. A UI não tem iframes, mas agora o remetente precisa ser o quadro principal.
- **Bluetooth:** sem ouvinte de `select-bluetooth-device`, o Electron escolhe sozinho o primeiro aparelho que a página pedir. Como ainda não há diálogo para isso, o pedido agora é recusado.
- **Aparelhos USB, HID e serial:** `setDevicePermissionHandler` agora nega tudo, como as outras permissões sem diálogo.
- **Menu padrão:** o menu do Electron trazia atalhos para abrir o DevTools e recarregar a UI. Ele foi removido (`Menu.setApplicationMenu(null)`), e os atalhos do Glove continuam em `before-input-event`. Isso também economiza um pouco de memória.
- **Electron 45.3.3 → 45.4.1:** traz as correções de segurança do Chromium da versão.

## Achados de 2026-11-27 (Fase 11)
- **UI trocada por variável de ambiente (itens 19 e 20):** o app empacotado carregava `ELECTRON_RENDERER_URL` na janela da UI, com o preload de `window.glove`. Corrigido no [BUG-005](../spec/bugs/BUG-005-ui-carrega-url-do-ambiente.md).
- **Electron 45.4.1 → 45.5.0** (item 16).
- **Teste em execução (itens 2 a 4, 6, 8, 9, 11 e 18):** o [FEAT-066](../spec/features/066-pagina-hostil.md) abre uma página hostil e confere as `webPreferences` de todo `WebContents` vivo.
- **Link do Windows virando opção do Chromium (item 15):** o registro passava `"%1"` sem `--`, e um link com aspas podia trazer opções como `--disable-web-security`. Corrigido no [FEAT-068](../spec/features/068-link-do-windows-sem-opcoes.md).
- **Scripts das abas (item 20):** a revisão anterior só citava o preload do Ghostery. Agora a tabela lista os três scripts do mundo isolado. O canal cosmético passa a recusar endereço que não seja `http(s)` ou que passe de 8 KB ([FEAT-070](../spec/features/070-scripts-das-abas-revisados.md)).
- **Permissões do perfil (RNF-SEG-08):** medido no Linux que a pasta do perfil nasce com `0700`. Nada a mudar.

## Consequências
- A cada versão principal do Electron, rever esta tabela: o checklist oficial pode ganhar itens.
- O item 4 fica sem `enableSandbox`. A regra de revisão é que toda `WebContentsView` e `BrowserWindow` use `tabWebPreferences` ou `uiWebPreferences`. Desde o FEAT-066, `tests/e2e/hostile-page.spec.ts` confere as opções de todo `WebContents` vivo (UI, abas, pop-up e janela privada) e falha se algum nascer sem sandbox.
