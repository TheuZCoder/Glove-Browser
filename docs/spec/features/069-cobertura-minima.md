# FEAT-069 — Cobertura mínima de testes por camada

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/069-cobertura-minima` |
| **Requisitos** | RNF-QUA |
| **Pilar principal** | Qualidade (segurança e confiabilidade) |
| **Fase do TODO** | Fase 11 |
| **ADRs relacionados** | ADR-0009 |
| **Autor / data** | Glove · 2026-11-27 |

## 1. Problema

A cobertura só era medida à mão, instalando `@vitest/coverage-v8` sem salvar. Nada avisava se ela caísse. Medido em 2026-11-27 (linhas): `domain` 99,7%, `application` 98,2%, `ipc` 100%, `contracts` 84,8%, `infrastructure` 59,2%; total 55,7% (a UI e a composição são cobertas pelos E2E).

## 2. Objetivo e fora de escopo

- **Objetivo:** `npm run test:coverage` com mínimo por camada, rodado pelo `npm run check` e pela CI.
- **Fora de escopo:** mínimo para `ui`, `composition`, `preload` e `index.ts`: dependem do Electron e são cobertos pelos 113 E2E, que não entram nesta medida.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | A cobertura atual | `npm run test:coverage` | Passa e mostra o resumo | manual |
| CA-02 | Uma camada abaixo do mínimo | `npm run check` | Falha com o nome da camada (conferido subindo `domain` para 100%) | manual |

## 6. Design técnico

| Arquivo | O que muda |
|---|---|
| `vitest.config.ts` | `coverage` com `provider: 'v8'` e `thresholds` por pasta |
| `package.json` | `test:coverage`; `check` usa ele; `@vitest/coverage-v8` em `devDependencies` |
| `.github/workflows/ci.yml` | Mesmo comando |
| `docs/CONVENCOES.md` | A regra |

Mínimos (linhas/ramos/funções/instruções): `domain` 98/94/98/98, `application` 96/90/95/95, `ipc` 98/98/98/98, `contracts` 80/95/95/80, `infrastructure` 55/55/48/55. Logo abaixo do medido, para não falhar por arredondamento.

### 6.4 Dependências novas

| Pacote | Versão | Licença | Tamanho | Manutenção | Por que não dá para evitar |
|---|---|---|---|---|---|
| `@vitest/coverage-v8` | 5.1.2 (igual ao Vitest) | MIT | 8 pacotes, só desenvolvimento | Mesmo time do Vitest | É o provedor oficial de cobertura do Vitest; não entra no app |

## 7. Privacidade, segurança e recursos

Só desenvolvimento: nada muda no navegador. `npm run check` fica cerca de 2 s mais lento.

## 9. Tarefas

- [x] Spec
- [x] Config, script, CI e convenção

## Histórico

- 2026-11-27: criada (Fase 11, item 7).
