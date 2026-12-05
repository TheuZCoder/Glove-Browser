# FEAT-133 — Título que muda sem parar vai à interface uma vez por segundo

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/133-titulo-que-muda-sem-parar` |
| **Requisitos** | RNF-PERF-01, RNF-PERF-02 (de `docs/spec/01-requisitos.md`) |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 (rotina diária de RAM e CPU) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de RAM e CPU · 2026-12-05 |

## 1. Problema

Muitas páginas trocam o próprio título sem parar: um chat que pisca "(1) Nova mensagem", um placar ou cronômetro ao vivo, um letreiro que rola no título. Cada troca chega ao Glove como `page-title-updated`, e cada uma agendava um envio do estado da janela com urgência `interaction` (~16 ms): o estado de todas as abas ia à interface e ela redesenhava a barra de abas. Com uma página trocando o título 10 vezes por segundo, a interface gastava ~500 ms de CPU a cada 20 s, e o processo principal ~180 ms. Vale também para a aba em segundo plano, onde o título nem aparece inteiro.

## 2. Objetivo e fora de escopo

**Objetivo:** a primeira troca de título chega à interface no próximo quadro, como antes; as trocas seguintes da mesma rajada (menos de 1 s depois da anterior) vão juntas, no máximo uma vez por segundo, como os contadores da FEAT-131.

**Fora de escopo:**
- Gravar menos títulos no histórico: medido, ~0,1 ms por gravação (seção 10). Juntar as gravações exigiria guardar o último título e gravá-lo depois, para não perder o final da rajada; não paga a complexidade.
- Mudar a pressa de carregamento, endereço, abas e cliques.

## 3. Histórias de usuário

- Como **usuário com um chat ou placar aberto**, quero que o título piscando não gaste processador redesenhando a interface 10 vezes por segundo.
- Como **usuário que navega**, quero ver o título da página nova na aba na hora, como antes.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma aba com página | A página troca o título pela primeira vez (ou depois de 1 s parada) | A UI é avisada com urgência `interaction` | unitário |
| CA-02 | O título acabou de mudar | Muda de novo em menos de 1 s | A UI é avisada com urgência `background` (até 1 s), com o título mais recente | unitário |
| CA-03 | Uma rajada de títulos | Cada troca | O histórico continua guardando o título, inclusive o último | unitário |
| CA-04 | Uma página que troca o título 10 vezes por segundo | 20 s de medição sem ferramenta conectada | A CPU da interface e a do principal caem na mediana de 3 rodadas | benchmark (manual) |

## 5. Comportamento e interface

**Fluxo principal**
1. A página troca o título; o Glove guarda o título na aba e no histórico, como antes.
2. Se a troca anterior da mesma página foi há menos de 1 s, o envio à interface é `background`: sai em até 1 s, junto com outras mudanças. Senão, é `interaction`.
3. Qualquer mudança `interaction` (carregamento, clique) antecipa o envio e leva o título junto.

Ao abrir uma página, o título aparece na hora: o fim do carregamento já é `interaction`. Numa rajada, o título na aba passa a andar de segundo em segundo.

**Estados de erro:** não se aplica (nenhum caminho novo de erro).

**Acessibilidade:** nenhuma mudança visual. Menos trocas por segundo na aba incomodam menos o leitor de tela.

**Textos:** nenhum.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `application` | `tab-events.ts` (`titleUrgencyOf`, `TITLE_BURST_MS`) | Pressa de cada troca de título, por página |
| `application` | `tab-host.ts`, `tab-manager.ts`, `tab-manager-options.ts` | `refresh` e `onChange` aceitam a urgência |
| composição | `src/main/index.ts` | `onChange` repassa a urgência ao `StatePublisher` |
| testes | `tab-manager.titles.test.ts`, `tests/benchmark/title-changes.spec.ts` | CA-01 a CA-03 e a medição |

O tempo da troca anterior fica no fecho dos eventos da view, sem campo novo na aba.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não muda nada: o histórico grava como antes |
| Expõe algo novo à página web ou à UI via IPC? | Não; o mesmo canal, menos vezes |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Memória: nada (um número por aba). CPU: medida com `title-changes.spec.ts` |
| Algum dado pode ir para log? Qual? | Não |

**Medição** (contêiner Linux x64, Xvfb, build de produção, sem ferramenta conectada, 3 rodadas de cada, página trocando o título 10 vezes por segundo):

```sh
npm run build && GLOVE_MEASURE=titles xvfb-run -a npx playwright test -c playwright.benchmark.config.ts title-changes
```

| | Principal (ms em 20 s) | Interface (ms em 20 s) |
|---|---|---|
| Antes | 190 / 170 / 180 (mediana 180) | 500 / 490 / 530 (mediana 500) |
| **Depois (adotado)** | 130 / 100 / 90 (mediana 100) | 60 / 60 / 60 (mediana 60) |
| Depois, e sem gravar no histórico as trocas da rajada | 80 / 80 / 80 | 60 / 70 / 60 |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | `titleUrgencyOf` e o `onChange` do `TabManager` | `src/main/application/tab-manager.titles.test.ts` |
| CA-03 | histórico com o último título | `src/main/application/tab-manager.titles.test.ts` |
| CA-04 | medição manual | `tests/benchmark/title-changes.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `application`: urgência por troca de título
- [x] Testes CA-01 a CA-03
- [x] Medição antes e depois (CA-04)
- [x] `docs/benchmarks/README.md` e TODO atualizados

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Todo título `background`? | Simples, mas o título de uma página de aplicativo (navegação sem recarregar) chegaria até 1 s atrasado | Não: só as trocas em rajada esperam |
| 2 | Gravar menos títulos no histórico? | Medido: principal 100 → 80 ms em 20 s (~0,1 ms por gravação) | Não: perderia o último título da rajada, ou exigiria gravar depois com mais estado |

## 11. Homologação

- [ ] No Windows, abrir uma página de chat ou placar que pisca o título e ver o título andar na aba (até uma vez por segundo)
- [ ] Navegar entre páginas e ver o título novo aparecer na hora
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-05 | Criação, implementação e medição (rotina diária de RAM e CPU) |
