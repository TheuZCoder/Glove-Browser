# ADR-0008 — Contratos IPC com esquemas de validação

**Status:** Aceito (decidido pelo mantenedor em 2026-11-16)
**Data:** 2026-11-16
**Decisão relacionada:** D-14
**Requisitos afetados:** RNF-SEG-03

## Contexto
No MVP, `ipcMain.handle` recebe `id: number` e `url: string` apenas por anotação de tipo, sem validação em tempo de execução. Se a UI for comprometida (ex.: XSS na página interna), o processo principal aceitaria qualquer payload.

## Decisão
- `src/contracts/` define, para cada canal: nome, esquema de entrada, esquema de saída.
- Biblioteca: Valibot (recomendação de D-14; Zod é alternativa aceitável).
- O roteador IPC é o único lugar que chama `ipcMain.handle`; aplica autenticação do remetente, validação e mapeamento de erros para `Result<T, GloveError>`.
- O preload é gerado a partir do mesmo contrato, para que UI e principal não divirjam.

## Implementação (Fase 1)
- `src/contracts/channels.ts` declara canais e os tipos de entrada/saída; `src/contracts/schemas.ts` tem os esquemas Valibot, checados contra esses tipos com `satisfies`. Se um canal mudar de um lado, o `typecheck` falha.
- Somente a **entrada** é validada em tempo de execução. A saída é produzida pelo próprio processo principal e tipada estaticamente; validá-la custaria CPU a cada evento sem reduzir a superfície de ataque. Isso muda se algum canal passar a repassar dados de fonte não confiável.
- O preload não importa o Valibot (fica com ~2 kB); a validação roda só no principal, que é a fronteira de confiança.
- Valibot 1.x, licença MIT, sem dependências transitivas; entra só no bundle do processo principal.

## Consequências
- Nova dependência de produção (pequena); registrar avaliação de licença (MIT) e tamanho no PR.
- Testes unitários do roteador cobrem: remetente inválido, payload inválido, erro do caso de uso.
