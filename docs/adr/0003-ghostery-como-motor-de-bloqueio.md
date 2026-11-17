# ADR-0003 — Usar o Ghostery Adblocker como motor de bloqueio

**Status:** Aceito (D-06 A, 2026-11-16, ao iniciar a Fase 2)
**Data:** 2026-11-16
**Decisão relacionada:** D-05, D-06
**Requisitos afetados:** RF-ADB-01..08, RF-PRV-01

## Contexto
O bloqueio precisa funcionar sem extensão, com filtros de rede e cosméticos. O MVP usa `@ghostery/adblocker-electron`, que se integra a uma `session` do Electron e carrega listas pré-compiladas (EasyList, EasyPrivacy, uBlock filters etc.).

## Opções consideradas
1. **Ghostery Adblocker (MPL-2.0)** — TypeScript puro, integração direta com `session`, filtros cosméticos, mantido ativamente, licença compatível com MIT (MPL é copyleft só por arquivo). Contras: mais lento que motores nativos em listas muito grandes.
2. **adblock-rust (Brave, MPL-2.0)** — muito rápido. Contras: módulo nativo a compilar por plataforma/versão do Electron; integração cosmética a construir.
3. **Motor próprio** — controle total; esforço e risco altíssimos.

## Decisão
Manter o Ghostery, isolado atrás de uma porta `ContentBlocker` (`enableFor(session)`, `disableFor(session)`, `isAllowedOn(domain)`, `onBlocked(callback)`) implementada em `infrastructure/blocker`.

Listas (D-05, recomendação B): instalador inclui uma lista serializada; atualização periódica a partir do CDN da Ghostery, desativável, registrada no ADR-0005.

## Consequências
- Contador de bloqueios usa os eventos `request-blocked` e `request-redirected` do motor (RF-ADB-03). Regras `$redirect` trocam scripts de anúncio/rastreio por versões inofensivas; para o usuário isso também é bloqueio.
- O motor mistura todas as listas e não guarda a lista de origem de cada regra. Para separar anúncios de rastreadores (FEAT-001), um segundo motor só com regras de **rede** das listas de privacidade (EasyPrivacy + uBO privacy, ~6 MB de memória) classifica cada bloqueio. Se ele não carregar, tudo conta como anúncio.
- Exceções por site viram regra de domínio no adaptador, sem lógica dentro do React (RF-ADB-04).
- O aviso de licença MPL-2.0 deve acompanhar o binário distribuído.
