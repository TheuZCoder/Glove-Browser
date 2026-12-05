# FEAT-087 — Atalhos que faltam

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/087-atalhos-que-faltam` |
| **Requisitos** | RF-NAV-18 (novo), RF-NAV-03, RF-NAV-02 |
| **Pilar principal** | Interface |
| **Fase do TODO** | Fase 17 (item 4 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

O RF-NAV-03 pede Ctrl+Shift+R, mas o mapa de atalhos não tinha a tecla. Faltavam também as teclas que todo navegador tem: F5, Ctrl+1 a Ctrl+9, Esc para parar e F11.

## 2. Objetivo e fora de escopo

**Objetivo:** as teclas abaixo, no mapa declarativo de `shortcuts.ts`, com teste.

**Fora de escopo:**
- Ctrl+Shift+Delete: pede abrir as configurações direto na seção de limpar dados, que a UI ainda não sabe receber de fora.
- Alt+Home: a página inicial do Glove é a nova guia, que já é Ctrl+T.

## 4. Critérios de aceite

| Tecla | Faz |
|---|---|
| F5 | Recarrega |
| Ctrl+Shift+R, Ctrl+F5, Shift+F5 | Recarrega sem o cache |
| Ctrl+1 a Ctrl+8 | Vai à aba daquela posição |
| Ctrl+9 | Vai à última aba |
| Esc | Para o carregamento, **só** enquanto a página carrega; parada, o Esc segue para ela. Na interface, o Esc continua fechando painéis e sugestões |
| F11 | Janela em tela cheia, com a barra do navegador (F11 de novo sai) |

## 6. Design técnico

- `domain/shortcuts.ts`: as teclas novas. Ctrl+1 a Ctrl+8 são geradas por um `map`.
- `application/tab-positions.ts`: contas de posição (vizinha, mover, Ctrl+N) fora do `TabManager`, que estava no limite de 400 linhas.
- `TabView.reload(ignoringCache)`: `reloadIgnoringCache()` do Electron.
- `composition/key-input.ts`: o Esc só é do navegador se a aba ativa carrega.

## 7. Privacidade, segurança e recursos

Nenhuma requisição, dado ou IPC novo. Memória e CPU: nada.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Cada tecla vira o comando certo | `domain/shortcuts.test.ts` |
| Unitário | Cada comando chama a ação certa | `application/browser-commands.test.ts` |
| Unitário | Contas de posição | `application/tab-positions.test.ts` |
| E2E | Ctrl+1 e Ctrl+9; Esc chega à página parada | `tests/e2e/shortcuts.spec.ts` |

## 11. Homologação

- [ ] No Windows: F5, Ctrl+Shift+R, Ctrl+1..9, F11, e Esc durante um carregamento lento
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
