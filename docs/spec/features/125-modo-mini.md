# FEAT-125 — Modo mini (vídeo flutuante)

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/125-modo-mini` |
| **Requisitos** | RF-NAV-40 (novo), RF-RES-02, RF-RES-15, RF-RES-17 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 21 |
| **ADRs relacionados** | ADR-0007 |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

O Matheus quer assistir a um vídeo, principalmente do YouTube, numa janelinha num canto da tela enquanto joga. O Chrome tem o picture-in-picture, mas escondido no botão direito (duas vezes no YouTube) e nada abre sozinho; no Glove não havia jeito nenhum.

## 2. Objetivo e fora de escopo

**Objetivo:** com um vídeo tocando, um botão na barra de endereço ou Ctrl+Shift+M põem o vídeo numa janelinha sempre por cima, no canto da tela. Melhor que o do Chrome:

- abre sozinho ao trocar de aba, minimizar a janela ou ir para outro programa (o jogo em primeiro plano, em janela ou em tela cheia sem bordas) com o vídeo tocando, e volta para a página quando o usuário volta para o Glove e para a aba ("Modo mini automático", ligado por padrão, em Configurações > Geral > Vídeos);
- funciona no vídeo incorporado de outro site (o player do YouTube num blog fica num iframe) e no site que proíbe (`disablePictureInPicture`): quem decide é o usuário;
- escolhe sozinho o vídeo certo: o maior tocando, não o anúncio pequeno nem o vídeo mudo do cabeçalho;
- a aba do vídeo flutuante nunca congela (FEAT-095, FEAT-103) nem é suspensa (FEAT-007), mesmo sem som.

**Fora de escopo:**
- Atalho global (com o jogo em primeiro plano e o Glove sem foco): pede `globalShortcut`, que rouba a tecla de todos os programas. Fica no TODO como P3.
- Janelinha própria do Glove (outra `BrowserWindow` com a página): custaria um processo de página inteiro. O picture-in-picture do Chromium reusa o processo e o decodificador da aba.
- Jogo em tela cheia exclusiva: nenhuma janela fica por cima dela, em nenhum navegador. Em tela cheia sem bordas (o padrão da maioria dos jogos hoje) a janelinha aparece.

## 3. Histórias de usuário

- Como **quem joga e assiste ao mesmo tempo**, quero **o vídeo num canto da tela, por cima do jogo**, para **não precisar alternar janelas**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma página com vídeo | O vídeo começa ou para | O botão "Modo mini" aparece na barra só com vídeo tocando ou flutuando | unitário · E2E |
| CA-02 | Vídeo tocando, também num iframe de outro site ou com `disablePictureInPicture` | O usuário clica no botão ou aperta Ctrl+Shift+M | O maior vídeo tocando vai para a janelinha; de novo, volta para a página | unitário · E2E |
| CA-03 | "Modo mini automático" ligado e vídeo tocando | O usuário vai para outra aba | O vídeo flutua; ao voltar para a aba, volta para a página. O que o usuário abriu à mão fica aberto | unitário · E2E |
| CA-04 | Opção desligada ou vídeo pausado | O usuário troca de aba | Nada abre | unitário |
| CA-05 | Vídeo tocando na aba ativa | A janela minimiza | O vídeo flutua antes de a janela congelar as abas, e a aba dele não congela nem é suspensa; ao voltar, o vídeo volta | unitário · manual |
| CA-06 | Vídeo flutuando | A aba abre outra página | O estado volta a "sem vídeo" | unitário |
| CA-07 | Opção ligada e vídeo tocando | O usuário clica no jogo (outro programa pega o foco, sem minimizar) | O vídeo flutua por cima do jogo e continua tocando; voltar para o Glove devolve. Ir para outra janela do Glove não conta | unitário · manual |

## 5. Comportamento e interface

**Fluxo principal**
1. O YouTube começa a tocar: o Chromium avisa (`media-started-playing`) e o Glove pergunta a cada quadro da página se há vídeo tocando. O botão aparece à direita do endereço.
2. Clique ou Ctrl+Shift+M: o vídeo vai para a janelinha, que o Chromium põe no canto de baixo à direita e lembra tamanho e posição. O botão fica na cor de ligado.
3. Trocar de aba ou minimizar com a opção ligada faz o mesmo sozinho; voltar devolve.

**Estados de erro**

| Situação | O que o usuário vê | Log |
|---|---|---|
| Página sem vídeo, ou que não responde em 1,5 s | Nada acontece | nada |
| O Chromium recusa (vídeo sem imagem ainda) | O botão continua desligado | nada |

**Acessibilidade:** o botão tem nome "Modo mini" e `aria-pressed`; a dica traz o atalho. A chave da configuração é um `SwitchRow` como as outras.

**Textos:** `addressBar.miniPlayer*`, `settings.video.*` e a palavra-chave `settings.keywords.video` (busca por "pip", "flutuante", "youtube" acha a seção).

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `mini-player.ts`, `browser-state.ts` (`TabState.miniPlayer`), `settings.ts`, canais | Estado `none`/`available`/`open`, canal do script das abas |
| `domain` | `media/mini-player.ts` | Confere o relatório que vem da página, junta os quadros e escolhe o quadro do vídeo |
| `application` | `tab-mini-player.ts`, `tab-manager.ts`, `tab-record.ts`, `tab-events.ts` | Quando abrir e fechar; a aba flutuando conta como "tocando" para o congelamento e a suspensão |
| `infrastructure` | `electron/page-mini-player.ts`, `tab-surface.ts` | Scripts nos quadros (`WebFrameMain.executeJavaScript`, com gesto do usuário para o Chromium deixar abrir) e escuta dos avisos |
| `preload` | `page/mini-player.ts` | Avisa quando o vídeo entra ou sai da janelinha por conta própria ("voltar para a aba", botão do site) |
| `infrastructure` | `electron/window-focus.ts` | Avisa quando o foco sai para outro programa e quando volta |
| `composition` | `window-lifecycle.ts` | Ao minimizar: primeiro o modo mini, depois o congelamento da janela; ao perder o foco para outro programa, o modo mini |
| `ui` | `AddressBar.tsx`, `PreferenceSections.tsx` (`VideoSection`), catálogo das configurações | Botão e chave |

### 6.2 Contratos IPC

| Canal | Entrada | Saída |
|---|---|---|
| `tabs:toggle-mini-player` | nenhuma (aba ativa) | `void` |
| `settings:set-auto-mini-player` | `boolean` | `void` |
| `glove-mini-player:changed` (página → principal) | nenhuma; só do quadro principal | — |

### 6.3 Dados persistidos

`autoMiniPlayer` nas preferências, versão 25, padrão `true`; quem vem da 24 recebe o padrão.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Rede por conta própria? | Não |
| Grava em disco? | Só a preferência |
| Expõe algo à página? | O script do Glove roda no mundo da página nos quadros (o Electron só tem mundo isolado no principal). Ele só lê os vídeos e pede o picture-in-picture; o que volta é conferido no domínio (números finitos, limitados). O aviso do script das abas não traz dado nenhum e só vale do quadro principal: no máximo faz o Glove conferir de novo. |
| Permissão sensível? | Não |
| Memória/CPU | Nenhum processo a mais: a janelinha é desenhada pelo processo da aba, com o mesmo decodificador (medido no Electron 45: 4 processos antes e depois; +20 MB de superfície de vídeo no xvfb, sem placa). Nada consulta de tempos em tempos: só os avisos de vídeo começou/parou do Chromium, consultas juntas viram uma. |
| Log? | Nada |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | Relatório da página e escolha do quadro | `src/main/domain/media/mini-player.test.ts` |
| CA-01 a CA-06 | Abrir, fechar, sozinho, minimizar, congelar, navegar | `src/main/application/tab-manager.mini-player.test.ts` |
| CA-01 a CA-03 | Botão, troca de aba, vídeo incorporado de outro site com `disablePictureInPicture` | `tests/e2e/mini-player.spec.ts` |

## 11. Homologação

- [ ] No Windows, YouTube tocando, Ctrl+Shift+M: a janelinha aparece no canto e fica por cima de um jogo em tela cheia sem bordas
- [ ] Trocar de aba, minimizar e clicar num jogo em janela ou tela cheia sem bordas abrem sozinho; voltar devolve o vídeo
- [ ] O vídeo continua tocando minimizado por mais de 5 minutos no perfil Economia (não congela)
- [ ] O botão "voltar para a aba" da janelinha devolve o vídeo e o botão da barra apaga
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-30 | Criação e implementação, a pedido do Matheus |
| 2026-11-30 | Também abre quando outro programa (o jogo) pega o foco, sem minimizar (CA-07), a pedido do Matheus |
