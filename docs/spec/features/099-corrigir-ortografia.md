# FEAT-099 — Corrigir ortografia com o corretor do sistema

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/099-corrigir-ortografia` |
| **Requisitos** | RF-NAV-22 (novo), RF-PRV-08 |
| **Pilar principal** | Interface |
| **Fase do TODO** | Fase 17 (item 16 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | ADR-0005 |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

O corretor ortográfico estava desligado em toda aba, porque no Linux o Chromium baixa dicionários de um servidor do Google (RF-PRV-08). No Windows e no macOS, o Electron usa o corretor do próprio sistema, que não baixa nada.

## 2. Objetivo e fora de escopo

**Objetivo:**
- Uma opção "Corrigir ortografia" em Configurações > Privacidade, desligada por padrão, que só aparece no Windows e no macOS.
- Ligada, o campo de texto sublinha as palavras erradas, e o botão direito mostra até 5 sugestões e "Adicionar ao dicionário".
- No Linux, a opção não aparece e o corretor continua desligado.

**Fora de escopo:**
- Escolher os idiomas à mão. Valem os idiomas do sistema.
- O corretor no Linux, que dependeria de dicionários baixados.

## 4. Critérios de aceite

- **CA-01** — No Windows e no macOS, ligar a opção liga o corretor em todas as janelas abertas na hora, sem recarregar. Desligar desliga.
- **CA-02** — No Windows, valem os idiomas do sistema que o corretor conhece: o exato (`pt-BR`) ou outro da mesma língua (`pt-PT`). Se o Chromium quiser um dicionário que o sistema não tem, o pedido vai para uma porta fechada da própria máquina (`127.0.0.1:9`), nunca para o Google.
- **CA-03** — No Linux, a opção não aparece. Ligar pelo IPC não liga nada: a sessão segue sem corretor e sem idiomas.
- **CA-04** — No menu do botão direito, sobre uma palavra errada num campo, as sugestões vêm primeiro, depois "Adicionar … ao dicionário". Sem sugestões, aparece "Sem sugestões", desabilitado.

## 6. Design técnico

- `domain/spellcheck`: `spellcheckAvailable(platform)`, `spellcheckLanguages(preferidos, disponíveis)` e `NO_DICTIONARY_DOWNLOADS_URL`.
- `applySpellcheck(session, ligado, ambiente)` fica em `session-hardening.ts`. `BrowsingSessions` aplica a preferência em cada sessão nova, logo depois do endurecimento, e em todas as abertas por `reapplySpellcheck`, como já faz com o proxy.
- `tabWebPreferences.spellcheck` só é `true` no Windows e no macOS, porque não muda depois de a aba nascer. Quem liga e desliga é a sessão.
- Preferência `spellcheck` (versão 22, padrão desligado). IPC `settings:set-spellcheck`. O estado leva `spellcheck` e `spellcheckAvailable`.
- O menu da página ganha os itens `replace-misspelling` (com `value`) e `add-to-dictionary`.

## 7. Privacidade, segurança e recursos

- **Dados:** o corretor do sistema roda no computador. A palavra guardada fica no dicionário do perfil, ou no do sistema no macOS.
- **Rede:** nenhum pedido. Desligado, a sessão fica sem idiomas, como antes (FEAT-039). Ligado, um dicionário que faltar é pedido a `127.0.0.1:9`.
- **Memória/CPU:** zero desligado. Ligado, a estimativa da proposta é de +1 a 3 MB por processo de página. Não deu para medir aqui, porque o contêiner é Linux.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Plataformas e escolha de idiomas | `domain/spellcheck/spellcheck.test.ts` |
| Unitário | CA-01, CA-02, CA-03 na sessão | `infrastructure/electron/spellcheck-session.test.ts` |
| Unitário | CA-04 | `domain/page-menu/page-menu.test.ts`, `infrastructure/electron/page-menu.test.ts` |
| Unitário | Preferência v22 e migração | `domain/preferences.test.ts` |
| E2E | CA-03 no Linux; nada sai (FEAT-039) | `tests/e2e/spellcheck.spec.ts`, `tests/e2e/privacy.spec.ts` |

## 11. Homologação

- [ ] No Windows: ligar, escrever "navgador" num campo, ver o sublinhado e trocar pela sugestão no botão direito
- [ ] No Windows, com um monitor de rede: ligar e conferir que nenhum pedido sai para `redirector.gvt1.com` nem para outro host
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
