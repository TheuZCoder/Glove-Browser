# FEAT-092 — Pular redirecionamentos de rastreio

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/092-pular-redirecionamentos` |
| **Requisitos** | RF-PRV-24 (novo), RF-PRV-09 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 17 (item 9 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | ADR-0005 |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Links de buscadores e redes sociais passam por uma página que registra o clique antes de mandar ao destino (`google.com/url?q=`, `l.facebook.com/l.php?u=` …). O RF-PRV-09 tira `utm_*` e afins, mas o salto continuava: um pedido a mais, e o site sabendo o que foi clicado.

## 2. Objetivo e fora de escopo

**Objetivo:** ao navegar para um desses endereços, o Glove vai direto ao destino que está no parâmetro, se ele for http(s), e tira dele os parâmetros de rastreio. "Copiar endereço do link" (FEAT-085) também copia o destino limpo. Vale onde vale o RF-PRV-09: com a proteção do site desligada, o endereço fica como está.

Tabela: `google.<país>/url` (`q`, `url`), `l.facebook.com` e `lm.facebook.com/l.php` (`u`), `l.messenger.com/l.php` (`u`), `l.instagram.com/` (`u`), `out.reddit.com/<id>` (`url`), `www.youtube.com/redirect` (`q`), `steamcommunity.com/linkfilter/` (`url`, `u`). Até 3 saltos seguidos.

**Fora de escopo:**
- Redirecionamentos que só o servidor conhece (encurtadores como `t.co` e `bit.ly`): o destino não está no endereço.
- Links abertos direto em janela nova pela página (`target=_blank`, clique do meio): o Chromium cria a página já navegando; vale o mesmo que hoje para o RF-PRV-09.

## 4. Critérios de aceite

- **CA-01** — Clicar num link `google.com/url?q=<destino>` abre o destino, sem `utm_*`, e a barra mostra o destino.
- **CA-02** — Destino `javascript:`, `file:` ou relativo não é seguido.
- **CA-03** — Outro caminho (`google.com/search?q=`) ou outro site com o mesmo parâmetro não muda.
- **CA-04** — Com a proteção desligada no site, o endereço fica como está.

## 6. Design técnico

- `domain/tracking-redirects.ts`: `skipTrackingRedirect` (tabela pura) e `withoutTracking` (salto + `withoutTrackingParams`).
- `TabLoader.withoutTracking` e o "copiar link" do menu passam a usar `withoutTracking`; `changesOnNavigation` já cobre os links da página.

## 7. Privacidade, segurança e recursos

- **Rede:** um pedido a menos por clique; o site de redirecionamento não recebe nada.
- **Segurança:** só destino http(s) válido; o host é conferido inteiro (`google.evil.com` não casa).
- **Memória/CPU:** um teste de endereço por navegação.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Tabela, saltos seguidos, CA-02, CA-03 | `domain/tracking-redirects.test.ts` |
| Unitário | Link da página vai direto | `application/tab-manager.navigation.test.ts` |
| E2E | CA-01 com `www.google.com` inexistente nos testes | `tests/e2e/tracking-redirects.spec.ts` |

## 11. Homologação

- [ ] No Windows, num resultado do Google aberto por um link `google.com/url?q=` (ex.: de um e-mail), conferir que a barra mostra o destino direto
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
