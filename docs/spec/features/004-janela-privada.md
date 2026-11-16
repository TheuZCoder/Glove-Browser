# FEAT-004 — Janela privada

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/004-janela-privada` |
| **Requisitos** | RF-PRV-02, RF-ADB-04 (parte "exceto em modo privado") |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | ADR-0002, ADR-0004, ADR-0008 |
| **Autor / data** | Glove · 2026-11-16 |

## 1. Problema

Tudo o que o usuário faz no Glove fica na mesma sessão persistente: cookies, cache e logins. Não há como navegar sem deixar rastro no computador.

## 2. Objetivo e fora de escopo

**Objetivo:** abrir uma janela cuja sessão vive só na memória e some quando a janela fecha.

**Fora de escopo:**
- Proxy ou Tor por janela (RF-PRV-10, Fase 5). A janela privada **não** esconde o IP nem a navegação do provedor ou da rede; a nova guia privada diz isso.
- Downloads (ainda não existem no Glove; quando existirem, os da janela privada seguem a RF-PRV-02).
- Histórico e restauração de sessão (Fase 3): quando entrarem, já nascem ignorando janelas privadas por causa de `BrowserState.isPrivate`.

## 3. Histórias de usuário

- Como **usuário**, quero **uma janela que não guarda cookies, cache nem logins** para usar uma conta num computador compartilhado ou pesquisar algo sem deixar rastro local.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | o Glove aberto | o usuário clica em "Nova janela privada" ou aperta Ctrl+Shift+N | abre uma janela identificada como privada | E2E |
| CA-02 | um cookie gravado numa janela privada | o usuário fecha a janela e abre outra privada no mesmo site | o cookie não existe mais | E2E |
| CA-03 | um cookie gravado na janela normal | o usuário abre o mesmo site na janela privada | o cookie não é enviado (sessões isoladas) | E2E |
| CA-04 | uma janela privada | o usuário abre uma página com anúncios | o bloqueador funciona e conta os bloqueios como na janela normal | E2E |
| CA-05 | uma janela privada | o usuário desliga "Proteção neste site" | vale só nas janelas privadas, não é gravado em disco e some quando a última janela privada fecha | unitário |
| CA-06 | um site liberado na janela normal | o usuário religa a proteção dele na janela privada | a janela normal e o arquivo de preferências não mudam | unitário |
| CA-07 | a janela privada é a última aberta | o usuário a fecha | o Glove encerra, como em qualquer última janela | manual |

## 5. Comportamento e interface

- **Abrir:** botão "Nova janela privada" na barra de ferramentas e atalho Ctrl+Shift+N (Cmd+Shift+N no macOS), em qualquer janela.
- **Identificação:** faixa de abas em tom roxo, selo "Privada" ao lado das abas e nova guia com o texto do que a janela privada faz e não faz.
- **Sessão:** cada janela privada tem a sua própria partição em memória (`glove-private-N`, sem `persist:`). Duas janelas privadas não compartilham cookies entre si. Ao fechar, o Glove apaga armazenamento, cache e credenciais HTTP da sessão e a solta.
- **Proteções:** a sessão privada recebe o mesmo endurecimento (UA neutro, permissões negadas, WebRTC) e o mesmo bloqueador.
- **Exceções por site:** as exceções salvas valem também na janela privada. O interruptor "Proteção neste site" numa janela privada cria um ajuste temporário (liberar **ou** religar) que só as janelas privadas enxergam.
- **Preferências globais** (bloqueio integrado, atualização das listas) mudadas numa janela privada são salvas: são configurações do navegador, não dados de navegação.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `shortcuts.ts`, `blocker/site-exceptions.ts` | Atalho com Shift; exceções efetivas da janela privada |
| `application` | `BlockerService`, `toggle-site-protection.ts`, `browser-commands.ts` | Ajustes temporários por escopo; comando `open-private-window` |
| `infrastructure` | `blocker/ghostery-blocker.ts`, `electron/main-window.ts` | Bloqueador em várias sessões, cada uma com o seu escopo |
| `ipc` | `router.ts` | Handlers recebem o remetente, para agir na janela certa |
| `main/index.ts` | — | Várias janelas, cada uma com abas, sessão e publicador próprios |
| `contracts` | `channels.ts`, `browser-state.ts` | Canal `window:open-private`; `BrowserState.isPrivate` |
| `ui` | `app/*`, `toolbar/*`, `new-tab/*`, `tabs/*` | Botão, selo e nova guia privada |

**Bloqueador em várias sessões.** O `enableBlockingInSession` do Ghostery registra handlers `ipcMain` globais a cada sessão e falha na segunda. O adaptador passa a registrar ele mesmo o preload e os handlers de rede em cada sessão e os handlers `ipcMain` uma única vez. Os handlers consultam o motor atual, então a troca de motor do FEAT-003 não precisa mais religar nada.

### 6.2 Contratos IPC

| Canal | Entrada | Saída |
|---|---|---|
| `window:open-private` | nenhuma | `void` |

### 6.3 Dados persistidos

Nenhum. Nada da janela privada vai para o disco.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede? | Não |
| Grava algo em disco? | Não. Partição sem `persist:` fica em memória; cache HTTP também |
| O que **não** protege? | IP, provedor, rede local, arquivos baixados, extensões do sistema. Está escrito na nova guia privada |
| Impacto | Uma janela a mais (um processo de UI) e uma sessão em memória |
| Dados em log? | Nenhum |

## 8. Plano de testes

| Critério | Arquivo |
|---|---|
| CA-01 a CA-04 | `tests/e2e/private-window.spec.ts` |
| CA-05, CA-06 | `src/main/domain/blocker/site-exceptions.test.ts`, `src/main/application/blocker-service.test.ts`, `toggle-site-protection.test.ts` |
| Atalho | `src/main/domain/shortcuts.test.ts` |
| Remetente no IPC | `src/main/ipc/router.test.ts` |

## 9. Tarefas

- [x] Spec
- [x] Bloqueador em várias sessões com escopo
- [x] Várias janelas no principal; IPC por remetente
- [x] Exceções temporárias da janela privada
- [x] UI: botão, selo, nova guia privada, atalho
- [x] E2E

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Janelas privadas compartilham sessão entre si? | A: uma sessão para todas (como o Chrome) · B: uma por janela | B: isolamento mais forte e limpeza simples ao fechar |
| 2 | Exceção por site feita na janela privada | A: esconder o interruptor · B: ajuste temporário só para janelas privadas | B: o usuário precisa conseguir consertar um site quebrado sem deixar rastro |
| 3 | Os ajustes temporários são por janela ou comuns às privadas? | A: por janela · B: comuns, apagados ao fechar a última | B: mais simples; nada vai para o disco em nenhum dos casos |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] CA-07 conferido à mão
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-16 | Criação e implementação |
