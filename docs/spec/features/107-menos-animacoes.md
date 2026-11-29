# FEAT-107 — Menos animações

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/107-menos-animacoes` |
| **Requisitos** | RF-RES-18 (novo), RNF-A11Y-03 |
| **Pilar principal** | Recursos e acessibilidade |
| **Fase do TODO** | Fase 19 (item 3 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-29 |

## 1. Problema

Carrosséis, fundos que se mexem e GIFs em laço gastam CPU o tempo todo e incomodam quem enjoa com movimento. O sistema já tem "reduzir movimento", mas pouca gente sabe onde fica, e o navegador não oferece a opção por conta própria.

## 2. Objetivo e fora de escopo

**Objetivo:** uma chave "Menos animações" em Configurações > Aparência, desligada por padrão. Ligada, todo site recebe `prefers-reduced-motion: reduce` (CSS e `matchMedia`) e os GIFs e PNGs animados tocam uma vez e param.

**Fora de escopo:**
- Ligar sozinho no perfil Economia: é escolha do usuário, porque muda o que ele vê nos sites.
- Parar vídeos ou animações feitas em JavaScript que ignoram o pedido do site.
- Valer na hora: a opção do Chromium só é lida ao abrir o Glove, como o escurecer sites (FEAT-065).

## 4. Critérios de aceite

- **CA-01** — Com a chave ligada, depois de reiniciar, `matchMedia('(prefers-reduced-motion: reduce)')` é verdadeiro em todo site.
- **CA-02** — Ao mudar a chave aparece o aviso de reiniciar; depois de reiniciar o aviso some e a chave continua como foi deixada.
- **CA-03** — Com a chave ligada, GIF animado toca uma vez e para.
- **CA-04** — Quem tinha preferências da versão 22 recebe a chave desligada.

## 6. Design técnico

- `domain/preferences.ts`: `lessMotion` (versão 23, padrão `false`).
- `infrastructure/electron/app-hardening.ts`: com a opção, `force-prefers-reduced-motion` na linha de comando do Chromium e `setImageAnimationPolicy('animateOnce')` em todo `WebContents` criado.
- `application/settings-commands.ts`: `setLessMotion` só grava; `browser-snapshot.ts` manda `lessMotion` e `lessMotionNow` (a desta execução) para o aviso de reiniciar.
- UI: `SwitchRow` em `AppearanceSection`, com o mesmo aviso do escurecer sites.

## 7. Privacidade, segurança e recursos

- **Dados:** nenhum. `prefers-reduced-motion` é uma das características que um site consegue ler; ligada, ela entra na impressão digital como em quem ligou a opção no sistema.
- **Memória/CPU:** zero quando desligada. Ligada, menos quadros para desenhar nos sites que respeitam o pedido e nos GIFs.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-04 | `domain/preferences.test.ts`, `infrastructure/storage/migrations.test.ts` |
| Unitário | Só grava e publica | `application/settings-commands.test.ts` |
| E2E | CA-02 e a opção do Chromium ligada só depois de reiniciar | `tests/e2e/less-motion.spec.ts` |

O Playwright emula `prefers-reduced-motion` em toda página que ele controla, então o E2E não consegue ler o `matchMedia` de verdade. O CA-01 foi conferido num Electron sem Playwright: com a opção, `matchMedia('(prefers-reduced-motion: reduce)')` dá `true`.

## 11. Homologação

- [ ] No Windows, ligar, reiniciar e abrir um site com carrossel que respeita o pedido (por exemplo, a página inicial da Apple): ele para
- [ ] Um GIF animado toca uma vez e para
- **Homologado por / data:**
