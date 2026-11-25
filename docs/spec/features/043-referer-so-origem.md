# FEAT-043 — Referer entre sites só com a origem

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/043-referer-so-origem` |
| **Requisitos** | RF-PRV-13 (novo), RF-PRV-01 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 5 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-25 |

## 1. Problema

O Chromium manda para outro site só a origem no cabeçalho Referer (`strict-origin-when-cross-origin`), mas a página pode pedir mais com `referrerpolicy="unsafe-url"` ou `<meta name="referrer">`. Assim, o endereço completo da página, com caminho e busca, chega a terceiros embutidos, como redes de anúncio e CDNs de rastreio.

## 2. Objetivo e fora de escopo

**Objetivo:** toda requisição para outro site leva no Referer só a origem (`https://site/`), peça a página o que pedir. No mesmo site, inclusive entre subdomínios, nada muda, para não quebrar login e proteção contra CSRF.

**Fora de escopo:**
- `document.referrer` dentro da página de destino: o Electron não deixa mudar sem alterar o Chromium. O cabeçalho é o que sai do computador.
- Tirar o Referer de vez: muitos sites usam a origem para liberar pagamentos e incorporações.
- Interruptor por site: a mudança não remove nada que o Chromium já não remova por padrão.

## 3. Histórias de usuário

- Como **pessoa que lê notícias**, quero que os anunciantes da página não saibam qual artigo eu leio, só o site.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Página que pede `unsafe-url` | Ela carrega uma imagem de outro site | O Referer que chega é só a origem da página | unitário e E2E |
| CA-02 | A mesma página | Ela carrega uma imagem de um subdomínio do mesmo site | O Referer chega completo, como a página pediu | unitário e E2E |
| CA-03 | Requisição sem Referer, ou com Referer que já é só a origem | Ela sai | Os cabeçalhos seguem sem cópia nem mudança | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Antes de cada requisição sair, o Glove lê o Referer.
2. Se o site do Referer (domínio registrável, como em `siteOf`) for diferente do site do destino, o Referer vira `origem + /`.
3. WebSocket (`ws:`, `wss:`) conta pelo host, como `http:` e `https:`.

**Estados de erro:** Referer fora de `http(s)` ou inválido segue como está. Não há mensagem para o usuário.

**Acessibilidade e textos:** não se aplica, não há interface.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `referrer.ts` | `crossSiteReferrer` e `withCrossSiteReferrer`: regra pura, sem Electron |
| `infrastructure` | `electron/session-hardening.ts` | `webRequest.onBeforeSendHeaders` em toda sessão (normal, privada e Tor) |

O bloqueador Ghostery usa `onBeforeRequest` e `onHeadersReceived`. O Electron aceita um ouvinte por evento, então não há disputa.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não grava. Vale igual nas janelas privada e Tor |
| Expõe algo novo à página web ou à UI via IPC? | Não |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Uma chamada por requisição no processo principal, que sai logo quando não há Referer. Sem cópia dos cabeçalhos quando nada muda. Benchmark FEAT-037 |
| Algum dado pode ir para log? Qual? | Nenhum |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02, CA-03 | Casos de site, subdomínio, sufixo privado, porta, WebSocket e entradas inválidas | `src/main/domain/referrer.test.ts` |
| CA-01, CA-02 | Servidor HTTPS anota o Referer da imagem do mesmo site e da de outro site | `tests/e2e/referrer.spec.ts` |

O E2E falha sem o ouvinte: chega `https://site.test:PORTA/artigo/longo?id=42` no outro site.

## 9. Tarefas

- [x] `domain`: `referrer.ts` com testes
- [x] `infrastructure`: ouvinte em `hardenSession`
- [x] E2E dos critérios de aceite
- [x] Requisito RF-PRV-13, README e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Seguir a proteção por site? | Sim · Não | Não: a regra só remove o que o Chromium já remove por padrão, então não quebra sites que funcionam no Chrome |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-25 | Criação, implementação e testes |
