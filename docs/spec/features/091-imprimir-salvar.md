# FEAT-091 — Imprimir e salvar a página

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/091-imprimir-salvar` |
| **Requisitos** | RF-NAV-21 (novo), RF-NAV-17, FEAT-016 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 17 (item 8 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Não havia Ctrl+P, "salvar como PDF" nem Ctrl+S: `print` e `downloadURL` da página não eram usados para isso.

## 2. Objetivo e fora de escopo

**Objetivo:** Ctrl+P abre o diálogo de impressão do sistema, que já tem "Salvar como PDF" (Microsoft Print to PDF no Windows, "Imprimir em arquivo" no Linux). Ctrl+S baixa a página pelo gerenciador de downloads, com a mesma pergunta de onde salvar. Os dois aparecem no menu do botão direito num lugar vazio da página.

**Fora de escopo:**
- "Página completa" com imagens e estilos numa pasta: pediria escolher o caminho fora do gerenciador de downloads. O Ctrl+S salva o HTML.
- Prévia de impressão própria do Glove: o diálogo do sistema já faz.

## 4. Critérios de aceite

- **CA-01** — Ctrl+S numa página da web baixa o HTML para a pasta de downloads, e a aba continua na página.
- **CA-02** — Ctrl+P abre o diálogo de impressão da página da aba ativa.
- **CA-03** — Nova guia, aba suspensa e páginas internas não imprimem nem salvam.
- **CA-04** — O menu do botão direito num lugar vazio mostra "Salvar página como…" e "Imprimir…".

## 6. Design técnico

- `domain/shortcuts.ts`: `print-page` (Ctrl+P) e `save-page` (Ctrl+S).
- `infrastructure/electron/page-output.ts`: `printPage` (`webContents.print`) e `savePage` (`downloadURL` só para http/https).
- `composition/key-input.ts`: acha a página da aba ativa pelo id do conteúdo; sem página, nada.
- `domain/page-menu`: grupo novo com os dois itens depois de voltar/avançar/recarregar.

## 7. Privacidade, segurança e recursos

- **Rede:** salvar pede a página de novo pela sessão da aba (proxy, DNS e bloqueador dela), como qualquer download.
- **Memória/CPU:** zero em repouso; o diálogo de impressão é do sistema e fecha sozinho.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-02, CA-03 | `infrastructure/electron/page-output.test.ts` |
| Unitário | Atalhos e comandos | `domain/shortcuts.test.ts`, `application/browser-commands.test.ts` |
| Unitário | CA-04 | `domain/page-menu/page-menu.test.ts`, `infrastructure/electron/page-menu.test.ts` |
| E2E | CA-01 | `tests/e2e/save-page.spec.ts` |

## 11. Homologação

- [ ] No Windows, Ctrl+P numa página e "Microsoft Print to PDF" gera o PDF
- [ ] Ctrl+S pergunta onde salvar e o arquivo abre no Glove
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
