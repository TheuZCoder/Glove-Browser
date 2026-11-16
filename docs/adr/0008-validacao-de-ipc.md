# ADR-0008 — Contratos IPC com esquemas de validação

**Status:** Proposto
**Data:** 2026-11-16
**Decisão relacionada:** D-14
**Requisitos afetados:** RNF-SEG-03

## Contexto
No MVP, `ipcMain.handle` recebe `id: number` e `url: string` apenas por anotação de tipo, sem validação em tempo de execução. Se a UI for comprometida (ex.: XSS na página interna), o processo principal aceitaria qualquer payload.

## Decisão (proposta)
- `src/contracts/` define, para cada canal: nome, esquema de entrada, esquema de saída.
- Biblioteca: Valibot (recomendação de D-14; Zod é alternativa aceitável).
- O roteador IPC é o único lugar que chama `ipcMain.handle`; aplica autenticação do remetente, validação e mapeamento de erros para `Result<T, GloveError>`.
- O preload é gerado a partir do mesmo contrato, para que UI e principal não divirjam.

## Consequências
- Nova dependência de produção (pequena); registrar avaliação de licença (MIT) e tamanho no PR.
- Testes unitários do roteador cobrem: remetente inválido, payload inválido, erro do caso de uso.
