# FEAT-094 — Esconder um elemento pelo botão direito

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/094-esconder-elemento` |
| **Requisitos** | RF-ADB-10 (novo), RF-ADB-07, RF-NAV-17 |
| **Pilar principal** | Bloqueio |
| **Fase do TODO** | Fase 17 (item 11 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Um anúncio ou faixa que as listas não pegam só sumia escrevendo a regra cosmética à mão nas regras pessoais (FEAT-032). Foi adiado na Fase 13 por pedir um seletor visual.

## 2. Objetivo e fora de escopo

**Objetivo:** "Esconder este elemento…" no menu do botão direito (FEAT-085). O Glove lê o elemento clicado e os pais dele, monta o seletor mais curto (primeiro id estável, até duas classes estáveis, ou a posição), mostra a regra `host##seletor` numa pergunta e, confirmada, grava nas regras pessoais. O elemento some na hora e nas próximas visitas.

**Fora de escopo:**
- Escolher o elemento passando o mouse (como o uBlock): o clique direito já aponta.
- A janela privada e a Tor: a regra fica gravada com o site, então o item não aparece lá.

## 4. Critérios de aceite

- **CA-01** — No menu de qualquer ponto da página (menos campos de texto), "Esconder este elemento…" vem por último.
- **CA-02** — Confirmar grava a regra e o elemento some na hora; recarregar não o traz de volta.
- **CA-03** — Cancelar não grava nada.
- **CA-04** — Classes e ids que parecem gerados (`css-1x2y`, `ember1234`) não entram no seletor.
- **CA-05** — Regra que o motor recusa só fica no log, sem o endereço.

## 6. Design técnico

- `domain/hide-element`: `selectorFor(caminho)`, `hideRuleFor`, `withRule` (sem repetir).
- `infrastructure/electron/page-element.ts`: lê o caminho num mundo isolado (`elementFromPoint`, corrigido pelo zoom) e pergunta com `dialog.showMessageBox`.
- `composition/hide-element.ts`: junta; grava por `CustomFiltersService.setRules`, que valida a regra no motor, e esconde na hora com `insertCSS`.
- `PageMenuContext.canHideElements`: janela normal e página http(s).

## 7. Privacidade, segurança e recursos

- **Dados:** a regra tem o host e fica nas regras pessoais, como uma escrita à mão. Da página só saem tag, id, classes e posição.
- **Segurança:** o seletor só tem nomes que casam com `[A-Za-z][\w-]*`; o motor valida antes de gravar.
- **Memória/CPU:** zero em repouso; é mais uma regra no motor carregado.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Seletor, CA-04, regra sem repetir | `domain/hide-element/hide-element.test.ts` |
| Unitário | CA-01 | `domain/page-menu/page-menu.test.ts` |
| Unitário | CA-02, CA-03, CA-05 | `composition/hide-element.test.ts` |
| E2E | CA-02 com o menu e a pergunta trocados no principal | `tests/e2e/hide-element.spec.ts` |

## 11. Homologação

- [ ] No Windows, esconder uma faixa de um site, fechar e abrir de novo, e conferir a regra em Configurações > Bloqueio
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
