# FEAT-047 — Teste de vazamento de memória

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/047-teste-vazamento-memoria` |
| **Requisitos** | RF-RES-01, RF-RES-06 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 7 |
| **ADRs relacionados** | ADR-0007 |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

O Glove promete ser leve, mas nenhum teste mostrava que ele devolve o que usa. Uma aba ou janela que, ao fechar, deixa uma view, um processo ou um ouvinte para trás só apareceria depois de horas de uso, como memória que só cresce.

## 2. Objetivo e fora de escopo

**Objetivo:** um teste E2E que abre e fecha abas e janelas privadas em série e falha se o processo principal não voltar ao que era.

**Fora de escopo:**
- Memória dos processos das páginas: cada um morre com a aba, e o teste confere a contagem de processos.
- Memória do processo da interface (React). Fica para um teste próprio se aparecer um problema.

## 3. Histórias de usuário

- Como **usuário que deixa o Glove aberto o dia todo**, quero **que abrir e fechar abas não aumente o uso de memória** para **o navegador continuar leve com o tempo**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | O Glove aquecido (4 abas e 2 janelas privadas abertas e fechadas) | 40 abas e 10 janelas privadas abrem, carregam e fecham | O número de views (`webContents`), janelas, processos e ouvintes do `app`, do `ipcMain` e da sessão normal volta ao do começo | E2E |
| CA-02 | O mesmo | O mesmo, com GC completo antes de cada medida | O heap do processo principal cresce menos de 4 MiB | E2E |

## 5. Comportamento e interface

Nada muda para o usuário. O teste abre o Glove com `--js-flags=--expose-gc` para poder chamar o GC do processo principal antes de medir.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `tests/e2e` | `memory-leak.spec.ts` (novo) | Voltas de abrir e fechar, medidas antes e depois |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. As páginas vêm do servidor local do teste. |
| Grava algo em disco? | Só o perfil descartável do teste. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Impacto esperado de memória/CPU | Nenhum no Glove; uns 5 s a mais na suíte E2E. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | Abrir e fechar em série | `tests/e2e/memory-leak.spec.ts` |

Primeira medida (Linux, Electron 45): heap do principal de 9,9 MB para 10,3 MB depois das 50 voltas; contagens iguais.

## 9. Tarefas

- [x] Spec
- [x] Teste
- [x] TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Onde roda | Benchmark à parte · Suíte E2E | Suíte E2E: leva poucos segundos, e um vazamento deve barrar o PR |
| 2 | Quantas voltas | 200 · 50 | 50: um vazamento de uma view ou um ouvinte por aba já muda a contagem na primeira volta; o heap tem folga de 4 MiB |

## 11. Homologação

- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação |
