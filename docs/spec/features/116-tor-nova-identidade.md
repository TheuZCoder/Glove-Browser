# FEAT-116 — Tor: nova identidade e versão `.onion`

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/116-tor-nova-identidade` |
| **Requisitos** | RF-PRV-32 (novo), RF-PRV-10 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 20 (item 8 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | ADR-0006 |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

A janela Tor (FEAT-035) não tem "Nova identidade": para os sites deixarem de ligar o que a pessoa fez antes com o que fará depois, ela precisa fechar todas as janelas Tor. E quando um site anuncia a versão `.onion` (cabeçalho `Onion-Location`), o Glove não avisa, então a página continua passando por um nó de saída.

## 2. Objetivo e fora de escopo

**Objetivo:**
- Botão "Nova identidade" ao lado do selo da janela Tor: fecha a janela, abre uma janela Tor nova e vazia (sessão nova, nada passa) e reinicia o `tor`, que sobe com pasta de dados vazia (circuitos e nó de entrada novos).
- Numa página HTTPS que anuncia `Onion-Location` com um endereço http(s) `.onion`, a barra mostra ".onion disponível"; o clique abre por ele.

**Fora de escopo:**
- Porta de controle do tor (`NEWNYM`): reiniciar o processo dá o mesmo resultado sem senha para guardar nem porta a mais.
- Redirecionar sozinho para o `.onion`: o Tor Browser também só oferece.
- `<meta http-equiv="onion-location">`: só o cabeçalho, por enquanto.

## 4. Critérios de aceite

- **CA-01** — "Nova identidade" fecha a janela Tor, abre outra só com a nova guia e o tor sobe de novo; a página seguinte abre pelo tor novo.
- **CA-02** — Outras janelas Tor abertas continuam, e passam a usar o tor novo (mesma porta).
- **CA-03** — O pedido só vale vindo de uma janela Tor.
- **CA-04** — Página HTTPS com `Onion-Location` válido mostra ".onion disponível"; página HTTP, página que já é `.onion` ou destino que não é `.onion` não mostram. O aviso some ao trocar de página.

## 6. Design técnico

- `application/tor-service.ts`: `renew()` marca o processo antigo como encerrado (o `onExit` dele não vira falha), espera ele terminar e sobe outro na mesma porta. `TorLauncher.stop` agora resolve quando o processo terminou de fato (a porta está livre). Se uma janela nova subiu o tor enquanto esperava, ou todas fecharam, não sobe outro.
- `composition/app-handlers.ts`: `tor:new-identity` começa a renovação, abre a janela Tor nova e fecha a que pediu.
- `domain/onion-location.ts`: as regras do Tor Browser para aceitar o cabeçalho.
- `infrastructure/electron/onion-location.ts` + `RequestGate.setHeadersObserver`: nas sessões Tor, lê o cabeçalho da página principal sem mudar a resposta; o endereço vai para a aba como um aviso da página (`recordFinding(..., 'onionLocation', ...)`), apagado a cada documento novo.
- UI: botão com ícone ao lado do selo Tor; ".onion disponível" à esquerda dos painéis da barra.

## 7. Privacidade, segurança e recursos

- **Privacidade:** a nova identidade não deixa nada da janela anterior (sessão, abas, circuitos).
- **Segurança:** o `.onion` só é aceito vindo de página HTTPS (um nó de saída não consegue forjar o cabeçalho), e só endereço http(s).
- **Memória/CPU:** zero em repouso; o leitor de cabeçalhos só existe nas sessões Tor.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | `renew` (troca, sem janela, janela fechando no meio) | `application/tor-service.test.ts` |
| Unitário | `stop` resolve depois do fim | `infrastructure/tor/tor-process.test.ts` |
| Unitário | CA-04 (regras e cabeçalho) | `domain/onion-location.test.ts`, `infrastructure/electron/onion-location.test.ts` |
| Unitário | Leitor de respostas do `RequestGate` | `infrastructure/electron/request-gate.scripts.test.ts` |
| E2E | CA-01 com o tor falso (conta as subidas) | `tests/e2e/tor-window.spec.ts` |
| Manual | CA-04 com tor de verdade (o tor falso não fala HTTPS) | homologação |

## 11. Homologação

- [ ] No Windows, com o tor real, abrir `https://duckduckgo.com` na janela Tor: aparece ".onion disponível" e o clique abre o `.onion`
- [ ] "Nova identidade" e conferir em `https://check.torproject.org` que o IP mudou
- **Homologado por / data:**

## Histórico

- 2026-11-30 — Implementado a pedido do Matheus (item 8 da 4ª rodada).
