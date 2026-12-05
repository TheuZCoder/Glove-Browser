# FEAT-090 — Fixar aba e menu da aba

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/090-fixar-aba` |
| **Requisitos** | RF-NAV-20 (novo), RF-RES-02, RF-RES-07, RF-NAV-05 |
| **Pilar principal** | Interface |
| **Fase do TODO** | Fase 17 (item 7 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | ADR-0007 (suspensão) |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

O RF-RES-02 diz que abas fixadas nunca são suspensas, mas não havia como fixar uma aba. A aba também não tinha menu do botão direito: duplicar, fechar outras ou fechar as da direita não existiam.

## 2. Objetivo e fora de escopo

**Objetivo:** o botão direito (ou a tecla de menu) numa aba abre um menu nativo com Recarregar, Duplicar, Fixar/Soltar aba, Silenciar site, Fechar aba, Fechar outras abas, Fechar abas à direita e Reabrir aba fechada. A aba fixada fica à esquerda, só com o ícone (FEAT-089), e volta fixada ao restaurar a sessão.

**Fora de escopo:**
- "Pedir um segundo Ctrl+W" da proposta: sem aviso na tela, parecia defeito. A fixada não fecha com Ctrl+W, Delete nem clique do meio; fecha pelo menu dela (ou soltando antes).
- Fixar a nova guia: não há página para guardar.
- Mover a aba para outra janela.

## 4. Critérios de aceite

- **CA-01** — Fixar leva a aba para o fim das fixadas; soltar, para logo depois delas.
- **CA-02** — Arrastar não mistura fixadas e comuns; o link aberto em segundo plano não entra entre as fixadas.
- **CA-03** — Ctrl+W, Delete e clique do meio não fecham a fixada; "Fechar aba" no menu fecha.
- **CA-04** — A fixada não é suspensa por tempo nem sob pressão de memória; o gerenciador de tarefas ainda a suspende se o usuário pedir.
- **CA-05** — A sessão salva guarda `pinned: true` e a aba volta fixada.
- **CA-06** — "Fechar outras" e "Fechar à direita" poupam as fixadas; as fechadas voltam com Ctrl+Shift+T.
- **CA-07** — "Duplicar" abre a cópia ao lado, com o histórico de voltar e avançar.

## 6. Design técnico

- `domain/tab-menu/tab-menu.ts`: itens do menu e quais abas cada "fechar" leva.
- `application/tab-positions.ts`: `moveInList` prende a aba no grupo dela (fixadas ou comuns).
- `TabManager`: `togglePin`, `duplicate`, `reload(ignoringCache, id)`; `closeActive` ignora a fixada. `TabRecord.pinned`, `TabState.pinned`.
- `domain/resources/tab-suspension.ts`: `SuspensionCandidate.isPinned`; fixada fica fora da suspensão, da pressão de memória e do próximo despertar (FEAT-041), então não acorda o relógio à toa.
- `domain/session/saved-session.ts`: `SavedTab.pinned?: true`; arquivos antigos continuam valendo.
- IPC `tabs:show-menu` (id da aba) → `composition/tab-menu.ts` monta o `Menu` nativo a cada clique.
- UI: `onContextMenu` na aba; a fixada esconde o título (fica para o leitor de tela, com a descrição "Fixada") e o botão de fechar.

Para caber no limite de 400 linhas do `tab-manager.ts`, saíram de lá `tab-findings.ts`, `sessionWindowOf`, `takeExternalPrompt` e `TabLoader.continueInsecure`.

## 7. Privacidade, segurança e recursos

- **Rede e dados:** nada novo; a sessão salva ganha só o campo `pinned`.
- **Memória/CPU:** zero em repouso; o menu é montado a cada clique e descartado. Abas fixadas não são suspensas, o que é escolha do usuário.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Itens do menu, quem cada "fechar" leva | `domain/tab-menu/tab-menu.test.ts` |
| Unitário | CA-01 a CA-07 | `application/tab-manager.pin.test.ts` |
| Unitário | Sessão salva com `pinned` | `domain/session/saved-session.test.ts` |
| E2E | Menu da aba, fixada à esquerda sem fechar, Ctrl+W | `tests/e2e/pinned-tabs.spec.ts` |

## 11. Homologação

- [ ] No Windows, fixar duas abas pelo botão direito, fechar e reabrir o Glove, conferir que voltam fixadas
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
