# ADR-0006 — Proteção de IP em etapas (proxy, depois Tor)

**Status:** Proposto
**Data:** 2026-11-16
**Decisão relacionada:** D-19, D-11
**Requisitos afetados:** RF-PRV-10, RF-PRV-11

## Contexto
A visão cita ocultar o IP e evoluir para anonimato absoluto, com referência ao Tor Browser. O anonimato do Tor Browser depende de proteções contra fingerprinting feitas dentro do motor do Firefox e de uniformidade entre todos os usuários. O Electron não permite reproduzir isso.

## Decisão (proposta)
1. **Etapa 1 (Fase 5):** proxy SOCKS5/HTTP configurável por janela via `session.setProxy`, com DNS resolvido pelo proxy.
2. **Etapa 2 (Fase 5+):** "janela Tor": o Glove inicia um binário `tor` oficial empacotado (verificado por assinatura), em processo filho que só existe enquanto a janela Tor está aberta, usa partição em memória e isolamento de circuito por domínio.
3. A interface descreve o modo como **"oculta seu IP dos sites"**, nunca como "anônimo", e recomenda o Tor Browser para anonimato forte.

## Consequências
- Distribuir o binário `tor` exige acompanhar as atualizações do Tor Project e incluir sua licença (BSD-3).
- WebRTC deve ser desligado na janela Tor; testes de vazamento de DNS e WebRTC são obrigatórios.
- Revisar este ADR antes da Fase 5 com o estado do Electron naquele momento.
