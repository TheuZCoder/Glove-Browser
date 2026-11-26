# FEAT-048 — Fuzz da barra de endereço, do IPC e dos dados guardados

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/048-fuzz-endereco-ipc` |
| **Requisitos** | RNF-SEG-03 (IPC validado), RF-NAV-01, RF-PRV-09 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 7 |
| **ADRs relacionados** | ADR-0008 (IPC) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Os testes de unidade conferem as entradas que alguém pensou em escrever. A barra de endereço, o IPC e os arquivos no disco recebem também o que ninguém pensou: texto colado com caracteres estranhos, payloads hostis de um renderer comprometido, arquivos cortados por uma queda de energia.

## 2. Objetivo e fora de escopo

**Objetivo:** testes que geram milhares de entradas a partir de uma semente fixa e conferem regras que valem para qualquer entrada.

**Fora de escopo:**
- Fuzz guiado por cobertura (libFuzzer, Jazzer.js). Pede dependência nova e roda por horas; o fuzz por semente roda junto com os testes comuns.
- Fuzz do Chromium e do Electron, que têm os deles.

## 3. Histórias de usuário

- Como **usuário**, quero **que nada do que eu digite ou cole quebre o navegador**.
- Como **mantenedor**, quero **que um renderer comprometido não consiga passar do esquema IPC**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Qualquer texto na barra de endereço | `resolveNavigation` | Devolve um endereço HTTP(S), que não muda se for digitado de novo, ou uma busca com o texto inteiro, ou recusa com `INVALID_ADDRESS`. Nunca outro erro | unitário |
| CA-02 | Qualquer endereço | Limpar rastreio, histórico, HTTPS primeiro, site, DoH, proxy | Nenhuma lança; nenhuma devolve esquema que não seja HTTP(S); o histórico nunca guarda usuário e senha | unitário |
| CA-03 | Qualquer payload, em qualquer canal | O roteador IPC recebe | Devolve um `Result`, nunca rejeita. O caso de uso só roda com o que o esquema aceitou, sem chaves `__proto__` ou `constructor`. Todo canal com entrada aceita e recusa algo durante o fuzz | unitário |
| CA-04 | Preferências, sessão e favoritos estragados | Ler do disco | Não lança. Preferências lidas, gravadas e lidas de novo saem iguais e válidas. O fuzz passa pelos caminhos válido, migrado e recusado | unitário |
| CA-05 | Qualquer endereço `glove://ui/…` | Servir um arquivo da interface | O arquivo está sempre dentro da pasta da interface | unitário |

## 5. Comportamento e interface

Nada muda para o usuário. Os testes rodam em `npm test` com 2000 rodadas por propriedade (4000 no IPC), em menos de 1 s no total.

Para rodar mais: `GLOVE_FUZZ_RUNS=100000 npx vitest run fuzz`. Para outra semente: `GLOVE_FUZZ_SEED=7`. Uma falha diz a semente e a entrada, para virar um teste comum.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `tests/support` | `fuzz.ts` (novo) | Gerador com semente (mulberry32), texto parecido com endereço, valores do structured clone, mutação de um valor válido |
| `domain` | `navigation.fuzz.test.ts`, `stored-data.fuzz.test.ts` (novos) | CA-01, CA-02, CA-04 |
| `ipc` | `router.fuzz.test.ts` (novo) | CA-03; gera payloads perto das bordas lendo os esquemas do valibot |
| `infrastructure` | `electron/ui-files.fuzz.test.ts` (novo) | CA-05 |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? | Não. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Impacto esperado de memória/CPU | Nenhum no Glove; menos de 1 s a mais nos testes. |

## 8. Plano de testes

| Critério | Arquivo |
|---|---|
| CA-01, CA-02 | `src/main/domain/navigation.fuzz.test.ts` |
| CA-03 | `src/main/ipc/router.fuzz.test.ts` |
| CA-04 | `src/main/domain/stored-data.fuzz.test.ts` |
| CA-05 | `src/main/infrastructure/electron/ui-files.fuzz.test.ts` |

Resultado: o fuzz achou duas entradas que quebravam a barra de endereço (`999.999.999.999` e meio emoji), corrigidas no [BUG-003](../bugs/BUG-003-barra-endereco-entrada-quebrada.md). Depois da correção, 50 mil rodadas com quatro sementes passaram sem falha.

## 9. Tarefas

- [x] Spec
- [x] Gerador e testes
- [x] BUG-003 corrigido em PR próprio
- [x] TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Biblioteca ou gerador próprio | fast-check · Gerador próprio | Gerador próprio: menos de 300 linhas, sem dependência nova, e a semente fixa basta para repetir uma falha |
| 2 | Quantas rodadas no `npm test` | 2000 · 100 mil | 2000: menos de 1 s. Mais rodadas, à mão, com `GLOVE_FUZZ_RUNS` |

## 11. Homologação

- [ ] Rodado com 100 mil rodadas e outra semente antes de um release
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação |
