# ADR-0006 — Proteção de IP em etapas (proxy, depois Tor)

**Status:** Aceito (Matheus, 2026-11-23, D-19 = A). Etapa 1 implementada em FEAT-033, etapa 2 em FEAT-035.
**Data:** 2026-11-16
**Decisão relacionada:** D-19, D-11
**Requisitos afetados:** RF-PRV-10, RF-PRV-11

## Contexto
A visão cita ocultar o IP e evoluir para anonimato absoluto, com referência ao Tor Browser. O anonimato do Tor Browser depende de proteções contra fingerprinting feitas dentro do motor do Firefox e de uniformidade entre todos os usuários. O Electron não permite reproduzir isso.

## Decisão (proposta)
1. **Etapa 1 (Fase 5):** proxy SOCKS5/HTTP configurável por janela via `session.setProxy`, com DNS resolvido pelo proxy.
2. **Etapa 2 (Fase 5+):** "janela Tor": o Glove inicia um binário `tor` oficial empacotado (verificado por assinatura), em processo filho que só existe enquanto a janela Tor está aberta, usa partição em memória e isolamento de circuito por domínio.
3. A interface descreve o modo como **"oculta seu IP dos sites"**, nunca como "anônimo", e recomenda o Tor Browser para anonimato forte.

## Revisão de 2026-11-23 (Electron 45.4.1)
- `session.setProxy` aceita `fixed_servers` com `socks5://` e `http://`. Nos dois, o Chromium manda o nome do site para o proxy, então o DNS não sai do computador. `<-loopback>` tira a exceção implícita de `localhost`.
- Sem `,direct` na regra, um proxy fora do ar faz a página falhar, em vez de sair direto.
- O Chromium não aceita usuário e senha em SOCKS5. Proxy com senha fica fora da etapa 1.
- As janelas normais compartilham uma sessão, então o proxy é por sessão: um para as normais e o mesmo para cada janela privada. A janela Tor da etapa 2 terá a sua.
- A D-11 ficou no nível A (básico): nada de scripts no mundo principal das páginas.

## Consequências
- Distribuir o binário `tor` exige acompanhar as atualizações do Tor Project e incluir sua licença (BSD-3).
- WebRTC deve ser desligado na janela Tor; testes de vazamento de DNS e WebRTC são obrigatórios.
- Revisar este ADR antes da Fase 5 com o estado do Electron naquele momento.
