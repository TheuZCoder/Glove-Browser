# FEAT-110 — Capturar a página

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/110-capturar-pagina` |
| **Requisitos** | RF-NAV-25 (novo) |
| **Pilar principal** | Navegação |
| **Fase do TODO** | Fase 19 (item 9 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-29 |

## 1. O que é

O usuário salva uma imagem da página sem extensão e sem mandar nada para a rede:

- **Ctrl+Shift+S** captura a área visível da aba ativa.
- O **menu do botão direito** da página oferece "Capturar área visível" e "Capturar página inteira", no grupo de salvar e imprimir.

## 2. Como funciona

- A área visível vem de `webContents.capturePage()`.
- A página inteira usa o protocolo do DevTools (`Page.getLayoutMetrics` e `Page.captureScreenshot` com `captureBeyondViewport`) por `webContents.debugger`. O depurador é anexado só durante a captura e solto num `finally`. A altura tem teto de 16 384 px, para a imagem não estourar a memória.
- Se o DevTools já estiver anexado à aba, a página inteira cai para a área visível.
- O PNG vai como endereço `data:` para o gerenciador de downloads (FEAT-016). Ele segue a mesma regra de "perguntar onde salvar" e aparece na lista de downloads.
- O nome do arquivo é `Captura <site> AAAA-MM-DD HH.MM.SS.png`.
- Só páginas `http(s)` capturam. Páginas internas e sites do modo cofre ficam de fora: o atalho não faz nada e o menu não mostra os itens.

**Custo:** zero em repouso. A captura gasta memória só enquanto o PNG é montado.

## 3. Critérios de aceite

- **CA-01** — Ctrl+Shift+S salva um PNG da área visível na pasta de downloads.
- **CA-02** — O menu da página mostra as duas capturas em `http(s)`, e nenhuma em página interna ou de site do cofre.
- **CA-03** — O nome do arquivo traz o site e a hora.
- **CA-04** — A página inteira solta o depurador depois da captura, mesmo com erro, e cai para a área visível se o DevTools já estiver anexado.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-03, recorte da página inteira | `src/main/domain/page-capture/page-capture.test.ts` |
| Unitário | CA-04 | `src/main/infrastructure/electron/page-capture.test.ts` |
| Unitário | CA-02 (itens do menu) | `src/main/domain/page-menu/page-menu.test.ts` |
| E2E | CA-01, CA-03 | `tests/e2e/page-capture.spec.ts` |

## 11. Homologação

- [ ] No Windows, Ctrl+Shift+S numa página comum salva o PNG e ele abre
- [ ] "Capturar página inteira" numa página longa salva a página toda
- [ ] Com "Perguntar onde salvar" ligado, a janela do sistema sugere o nome `Captura ...png`
- **Homologado por / data:**
