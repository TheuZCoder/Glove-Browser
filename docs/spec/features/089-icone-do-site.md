# FEAT-089 — Ícone do site nas abas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/089-icone-do-site` |
| **Requisitos** | RF-NAV-19 (novo) |
| **Pilar principal** | Interface |
| **Fase do TODO** | Fase 17 (item 6 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Toda aba mostra o mesmo globo. Com várias abas abertas, só o título diferencia uma da outra, e ele some quando as abas ficam estreitas.

## 2. Objetivo e fora de escopo

**Objetivo:** a aba mostra o ícone que a página declara. O Glove baixa só um ícone por página, e só do mesmo site dela; sem um assim, tenta o `/favicon.ico` do próprio endereço. Sem ícone, fica o globo.

**Fora de escopo:**
- Ícones no histórico, nos favoritos e nas sugestões: pediriam guardar imagens em disco. Fica para depois, se valer.
- Ícone de outro site (CDN): seria mais um pedido a um terceiro a cada página.

## 4. Critérios de aceite

- **CA-01** — Uma página com `<link rel="icon">` do mesmo site mostra o ícone na aba no lugar do globo.
- **CA-02** — Um ícone de outro site não é baixado; o Glove pede o `/favicon.ico` do endereço da página.
- **CA-03** — Trocar de página apaga o ícone; a resposta atrasada da página anterior é descartada. Uma âncora (`#`) mantém o ícone.
- **CA-04** — A aba com a rede cortada (FEAT-054) não pede ícone.
- **CA-05** — Resposta que não é imagem, erro HTTP, arquivo acima de 256 KB ou falha de rede deixam o globo.

## 6. Design técnico

- `domain/favicon/favicon.ts`: `faviconCandidate(candidatos, página)` escolhe o ícone (mesmo site, `data:image/...` pequeno, ou `/favicon.ico`).
- `infrastructure/electron/page-favicon.ts`: baixa com `session.fetch` da sessão da aba (proxy, DNS e bloqueador dela), `credentials: 'omit'`, 5 s de limite. Reduz com `nativeImage` a 32 px em PNG; o que ele não lê (SVG, ICO fora do Windows) vai como veio até 8 KB. Lembra os últimos 64 ícones por sessão (a janela privada tem o dela), então navegar no mesmo site não pede o ícone de novo.
- `page-favicon-updated` vira `TabViewEvents.onFaviconsFound`; `tab-events.ts` decide e pede `TabView.favicon(url)`.
- `TabState.favicon` (`data:` ou `null`); `TabItem` desenha `<img>` de 14 px. A CSP da interface já aceita `data:` em `img-src`, e a interface não pede nada à rede.

## 7. Privacidade, segurança e recursos

- **Rede:** no máximo um pedido por página, ao próprio site, sem cookies; nenhum quando o ícone já está no cache da sessão.
- **Dados:** nada vai para o disco. A janela privada não compartilha o cache da normal.
- **Segurança:** só `image/*`; SVG dentro de `<img>` não roda script.
- **Memória/CPU:** ~1 a 3 KB por aba (PNG de 32 px), no máximo 8 KB; o cache guarda até 64 ícones por sessão.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Escolha do ícone (mesmo site, `data:`, `/favicon.ico`, fora de http) | `domain/favicon/favicon.test.ts` |
| Unitário | CA-01 a CA-04 no gerenciador de abas | `application/tab-manager.favicon.test.ts` |
| Unitário | CA-05, sem cookies, cache por sessão | `infrastructure/electron/page-favicon.test.ts` |
| E2E | CA-01 | `tests/e2e/favicon.spec.ts` |

## 11. Homologação

- [ ] No Windows, abrir alguns sites (YouTube, Wikipédia, GitHub) e conferir os ícones nas abas
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
