# FEAT-142 — Ícone da aba que muda sem parar vai à interface uma vez por segundo

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/142-icone-que-muda-sem-parar` |
| **Requisitos** | RNF-PERF-01, RNF-PERF-02 (de `docs/spec/01-requisitos.md`) |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 (rotina diária de RAM e CPU) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de RAM e CPU · 2026-12-08 |

## 1. Problema

Há páginas que trocam o próprio ícone sem parar: um contador de mensagens não lidas, um cronômetro, um indicador de progresso ou de áudio desenhado num `canvas` e posto no `<link rel="icon">` como `data:image/...`. Cada troca chega ao Glove como `page-favicon-updated`; o ícone embutido vale direto (FEAT-089), e cada um agendava um envio do estado da janela com urgência `interaction` (~16 ms): o estado de todas as abas ia à interface, que redesenhava a barra de abas e decodificava a imagem nova. Com uma página trocando o ícone 10 vezes por segundo, a interface gastava ~660 ms de CPU a cada 20 s, e o processo principal ~220 ms. É o mesmo caso dos títulos em rajada (FEAT-133), que ficou de fora dela.

## 2. Objetivo e fora de escopo

**Objetivo:** a primeira troca de ícone chega à interface no próximo quadro, como antes; as seguintes da mesma rajada (menos de 1 s depois da anterior) vão juntas, no máximo uma vez por segundo, com a mesma regra dos títulos (FEAT-133).

**Fora de escopo:**
- Ignorar ícones animados ou limitar quantos a página pode trocar: o ícone mais recente continua aparecendo.
- Mudar o download do ícone (FEAT-089), que já ignora o mesmo endereço repetido.

## 3. Histórias de usuário

- Como **usuário com um chat ou cronômetro aberto**, quero que o ícone animado não gaste processador redesenhando a interface 10 vezes por segundo.
- Como **usuário que navega**, quero ver o ícone do site novo na aba na hora, como antes.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma aba com página | A página troca o ícone pela primeira vez (ou depois de 1 s parada) | A UI é avisada com urgência `interaction` | unitário |
| CA-02 | O ícone acabou de mudar | Muda de novo em menos de 1 s | A UI é avisada com urgência `background` (até 1 s), com o ícone mais recente | unitário |
| CA-03 | Uma página que troca o ícone 10 vezes por segundo | 20 s de medição sem ferramenta conectada | A CPU da interface e a do principal caem na mediana de 3 rodadas | benchmark (manual) |

## 5. Comportamento e interface

**Fluxo principal**
1. A página troca o ícone; o Glove escolhe e carrega o ícone como antes (FEAT-089).
2. Se a troca anterior da mesma página foi há menos de 1 s, o envio à interface é `background`: sai em até 1 s, junto com outras mudanças. Senão, é `interaction`.
3. Qualquer mudança `interaction` (carregamento, clique) antecipa o envio e leva o ícone junto.

Numa rajada, o ícone na aba passa a andar de segundo em segundo.

**Estados de erro:** não se aplica.

**Acessibilidade:** nenhuma mudança visual além do ícone animado andar mais devagar, o que distrai menos.

**Textos:** nenhum.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `application` | `tab-events.ts` (`burstUrgencyOf`, `PAGE_BURST_MS`, antes `titleUrgencyOf` e `TITLE_BURST_MS`) | Pressa de cada troca de título e de ícone, por página |
| testes | `tab-manager.favicon.test.ts`, `tab-manager.titles.test.ts`, `tests/benchmark/favicon-changes.spec.ts` | CA-01, CA-02 e a medição |

A pressa é decidida quando o ícone novo é pedido (uma troca que repete o pedido anterior não conta) e usada quando ele chega. O tempo da troca anterior fica no fecho dos eventos da view, sem campo novo na aba.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não |
| Expõe algo novo à página web ou à UI via IPC? | Não; o mesmo canal, menos vezes |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Memória: nada (um número por aba). CPU: medida com `favicon-changes.spec.ts` |
| Algum dado pode ir para log? Qual? | Não |

**Medição** (contêiner Linux x64, Xvfb, build de produção, sem ferramenta conectada, 3 rodadas de cada, página trocando o ícone `data:image/svg+xml` 10 vezes por segundo):

```sh
npm run build && GLOVE_MEASURE=favicons xvfb-run -a npx playwright test -c playwright.benchmark.config.ts favicon-changes
```

| | Principal (ms em 20 s) | Interface (ms em 20 s) |
|---|---|---|
| Antes | 210 / 220 / 240 (mediana 220) | 620 / 660 / 700 (mediana 660) |
| **Depois** | 140 / 140 / 120 (mediana 140) | 90 / 90 / 80 (mediana 90) |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | `onChange` do `TabManager` numa rajada de ícones | `src/main/application/tab-manager.favicon.test.ts` |
| CA-03 | medição manual | `tests/benchmark/favicon-changes.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `application`: urgência por troca de ícone
- [x] Testes CA-01 e CA-02
- [x] Medição antes e depois (CA-03)
- [x] `docs/benchmarks/README.md` e TODO atualizados

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Todo ícone `background`? | Simples, mas o ícone de uma página nova chegaria até 1 s atrasado | Não: só as trocas em rajada esperam, como os títulos |
| 2 | Uma regra de rajada para título e ícone juntos? | Uma troca de título faria a troca de ícone seguinte esperar | Não: cada um tem o seu relógio; a função é a mesma |

## 11. Homologação

- [ ] No Windows, abrir uma página com ícone animado ou contador no ícone e ver o ícone andar na aba (até uma vez por segundo)
- [ ] Navegar entre sites e ver o ícone novo aparecer na hora
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-08 | Criação, implementação e medição (rotina diária de RAM e CPU) |
