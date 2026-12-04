# FEAT-121 — Vídeos e posts incorporados só carregam ao clicar

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/121-incorporados-ao-clicar` |
| **Requisitos** | RF-RES-21 (novo), RF-ADB-02, RF-RES-01 |
| **Pilar principal** | Leveza |
| **Fase do TODO** | Fase 20 (item 2 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

Um vídeo do YouTube, um post do X ou do Instagram, um mapa ou uma caixa de comentários dentro de uma notícia é um `iframe` de outro site. Com o isolamento de sites, cada um vira um processo com o player ou o script inteiro do serviço, mesmo que o usuário nunca role até ele. E o serviço fica sabendo que o usuário leu a página.

## 2. Objetivo e fora de escopo

**Objetivo:** o quadro dos serviços da lista não carrega. No lugar dele fica um retângulo do mesmo tamanho com o nome do serviço e o botão "Carregar vídeo do YouTube" (ou post, mapa, comentários). O clique carrega só aquele quadro. Vale onde a proteção vale: desligar o escudo no site (ou o bloqueador) faz os incorporados dele carregarem.

Serviços: YouTube (e `youtube-nocookie.com`), Vimeo, TikTok, X, Instagram, Facebook, Google Maps e Disqus.

**Fora de escopo:**
- Players montados por script, sem `iframe` do serviço.
- Quadro dentro de outro quadro de fora: fica parado, sem botão (o script das abas só vê o documento principal).
- Uma chave própria nas configurações; se fizer falta, entra depois.

## 4. Critérios de aceite

- **CA-01** — Numa página protegida, o `iframe` de um serviço da lista não faz pedido nem cria processo; no lugar dele fica um retângulo do mesmo tamanho e no mesmo lugar.
- **CA-02** — O retângulo diz o serviço, tem o botão "Carregar <tipo> do <serviço>" e explica que o serviço só fica sabendo da visita se o usuário carregar.
- **CA-03** — O clique (de verdade; um clique de script da página não vale) libera um carregamento daquele endereço, e o mesmo `iframe` volta para o lugar.
- **CA-04** — Com a proteção desligada no site, ou o bloqueador desligado, o quadro carrega direto.
- **CA-05** — A página do próprio serviço carrega os quadros dele (o YouTube com o player do YouTube).

## 5. Medição

Página local com 3 `iframe`s de outros sites (vazios), Electron 45, 4 s depois de abrir:

| | Processos | Memória somada |
|---|---|---|
| Quadros carregados | 7 | 680 a 689 MB |
| Quadros parados no portão | 4 | 441 MB |

Cada quadro parado é um processo a menos (cerca de 80 MB de conjunto de trabalho, num quadro vazio; o player do YouTube pesa mais).

## 6. Design técnico

- `domain/embeds/embed-services.ts`: a lista (host e caminho de cada serviço) e o texto do botão.
- `application/embed-guard.ts`: `EmbedGuard.inspect` para só `subFrame` da lista, em página protegida e de outro site; `allowOnce` guarda o endereço liberado pelo clique, que vale um pedido.
- `RequestGate.setEmbeds`: o mesmo portão do bloqueador, da dieta e do cofre; confere só quadros.
- Principal → página: `glove-embeds:blocked` com endereço, rótulo e serviço. Página → principal: `glove-embeds:load`, aceito só do documento principal e só para endereço da lista.
- `preload/page/embeds.ts`: acha os `iframe`s com aquele endereço, põe no lugar um `div` com raiz de sombra fechada (o CSS da página não mexe nele) e devolve o mesmo `iframe` depois do clique.

## 7. Privacidade, segurança e recursos

- **Privacidade:** o serviço não recebe pedido nenhum (nem cookie, nem Referer) até o clique.
- **Segurança:** o script da página não alcança o canal (mundo isolado) e o clique precisa ser de verdade (`isTrusted`). O principal confere o endereço contra a lista antes de liberar.
- **Memória/CPU:** um processo a menos por incorporado não carregado. Em repouso, nada: a conferência é uma busca na lista só para pedidos de quadro.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Serviços da lista e o que não é | `domain/embeds/embed-services.test.ts` |
| Unitário | Parar, liberar uma vez, sem proteção, mesmo site | `application/embed-guard.test.ts` |
| Unitário | O portão só confere quadros | `infrastructure/electron/request-gate.test.ts` |
| E2E | CA-01 a CA-04 | `tests/e2e/embeds.spec.ts` |
