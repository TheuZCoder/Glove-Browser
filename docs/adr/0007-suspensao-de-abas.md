# ADR-0007 — Suspensão de abas inativas por descarte do WebContents

**Status:** Proposto
**Data:** 2026-11-16
**Decisão relacionada:** D-21
**Requisitos afetados:** RF-RES-01..04, RNF-PERF-01

## Contexto
Cada aba é uma `WebContentsView` com processo de renderização próprio. O pilar de recursos pede suspensão de abas inativas sem sacrificar isolamento.

## Opções consideradas
1. **Descartar o WebContents** (destruir a view e guardar URL, título, favicon e posição de rolagem quando possível); recriar ao ativar. Libera o processo inteiro.
2. **Congelar** com `webContents.setBackgroundThrottling` e `Page.setWebLifecycleState('frozen')` via depurador. Mantém memória, só reduz CPU.
3. **Compartilhar processos entre abas** para economizar RAM. Rejeitado: reduz isolamento (contraria o pilar).

## Decisão (proposta)
- `backgroundThrottling: true` em todas as abas (CPU).
- Descarte (opção 1) depois do tempo do perfil ativo (D-21), decidido por uma função pura `selectTabsToSuspend(tabs, now, profile)` no `domain`.
- Nunca suspender: aba ativa, fixada, tocando áudio, usando câmera/microfone, com formulário editado (detectado via evento `beforeunload` registrado) ou com download em andamento.

## Consequências
- Ao reativar, a página recarrega; estado não salvo pode ser perdido nos casos que a detecção não cobre. Mostrar indicador visual de aba suspensa.
- Benchmark de memória da Fase 1 serve de linha de base para medir o ganho.
