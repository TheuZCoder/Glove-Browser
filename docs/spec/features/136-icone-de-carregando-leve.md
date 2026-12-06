# FEAT-136 — Ícone de carregando em passos, parado depois de 5 voltas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/136-icone-de-carregando-leve` |
| **Requisitos** | RNF-PERF-01, RNF-PERF-02 (de `docs/spec/01-requisitos.md`) |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 (rotina diária de RAM e CPU) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de RAM e CPU · 2026-12-06 |

## 1. Problema

Enquanto uma aba carrega, o ícone dela gira sem parar (`.spin`, uma volta a cada 0,9 s, suave). Toda animação faz a interface e a GPU produzirem um quadro novo a cada atualização da tela. Uma página que demora ou não termina de carregar (uma imagem ou um script que o servidor não entrega, uma rede lenta, o Tor) mantinha o ícone girando: a interface gastava ~260 ms e a GPU ~280 ms de CPU a cada 20 s, só pelo ícone (mais de 2,5% de um núcleo somados), com a janela à vista.

## 2. Objetivo e fora de escopo

**Objetivo:** o ícone gira em 8 passos por volta (o desenho clássico de "carregando") e para depois de 5 voltas (5 s). A aba continua mostrando o ícone de carregando no lugar do favicon até a carga acabar, então ainda se vê que ela carrega.

**Fora de escopo:**
- Mudar o ícone, o botão parar/recarregar ou o que conta como "carregando".
- Movimento reduzido: já para na hora (RNF-A11Y-03, `motion.css`), sem mudança.

## 3. Histórias de usuário

- Como **usuário numa rede lenta ou no Tor**, quero que uma página que demora não gaste processador só para girar um ícone.
- Como **usuário que abre um site**, quero ver que a aba está carregando.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Movimento normal | O ícone de carregando aparece | Gira em `steps(8)` e para depois de 5 voltas | E2E |
| CA-02 | Movimento reduzido | O ícone aparece | Não gira (como antes) | E2E (existente) |
| CA-03 | Uma aba que não termina de carregar | 20 s de medição sem ferramenta conectada, depois de 3 s | A CPU da interface e da GPU cai na mediana de 3 rodadas | benchmark (manual) |

## 5. Comportamento e interface

1. A aba começa a carregar: o ícone aparece e gira, um passo a cada 1/8 de volta.
2. Depois de 5 s, o ícone fica parado, ainda no lugar do favicon.
3. A carga termina: o favicon volta. Uma carga nova cria o ícone de novo, e ele volta a girar.

**Estados de erro:** não se aplica.

**Acessibilidade:** menos movimento contínuo na tela; o ícone segue igual para o leitor de tela.

**Textos:** nenhum.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| UI | `src/ui/app/styles/page-states.css` (`.spin`) | A animação do ícone |
| testes | `tests/e2e/loading-icon.spec.ts`, `tests/benchmark/loading-spinner.spec.ts` | CA-01 e a medição |

Só CSS: `animation: rotate 1s steps(8) 5`. O `TabIcon` já troca de elemento quando `isLoading` muda, então cada carga começa a animação do zero.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não |
| Expõe algo novo à página web ou à UI via IPC? | Não |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Memória: nada. CPU: medida com `loading-spinner.spec.ts` |
| Algum dado pode ir para log? Qual? | Não |

**Medição** (contêiner Linux x64, Xvfb, GPU por software, build de produção, sem ferramenta conectada, 3 rodadas de cada, uma aba cuja imagem nunca chega):

```sh
npm run build && GLOVE_MEASURE=spinner xvfb-run -a npx playwright test -c playwright.benchmark.config.ts loading-spinner
```

Carga longa (20 s, começando 3 s depois de abrir), ms de CPU:

| | Interface | GPU | Principal |
|---|---|---|---|
| Antes (suave, sem fim) | 240 / 260 / 290 (mediana 260) | 270 / 280 / 290 (mediana 280) | 10–20 |
| Sem animação (piso) | 0 / 0 / 0 | 0 / 10 / 0 | 10–20 |
| `steps(8)`, sem fim | 170 / 150 / 160 (mediana 160) | 180 / 170 / 170 (mediana 170) | 10–20 |
| `1,2s steps(4)`, sem fim | 150 / 120 / 140 (mediana 140) | 150 / 140 / 140 (mediana 140) | 10–20 |
| `steps(8)` nos filhos do SVG (sem compor) | 160 / 160 / 160 | 180 / 160 / 170 | 10–20 |
| **`1s steps(8) 5` (adotado)** | 30 / 20 / 20 (mediana 20) | 20 / 30 / 20 (mediana 20) | 10–20 |

Primeiros segundos (`GLOVE_SPINNER_FIRST=1`, 4,5 s a partir de 0,3 s depois de abrir): interface 80 / 50 / 60 → 50 / 30 / 50 ms, GPU 80 / 70 / 70 → 40 / 30 / 50 ms.

Menos passos por segundo não basta: o Chromium segue acordando a cada quadro enquanto existe animação. Só parar a animação leva ao piso.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | estilo calculado de `.spin` | `tests/e2e/loading-icon.spec.ts` |
| CA-02 | movimento reduzido | `tests/e2e/accessibility.spec.ts` (existente) |
| CA-03 | medição manual | `tests/benchmark/loading-spinner.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] CSS do ícone
- [x] Teste CA-01
- [x] Medição antes e depois (CA-03)
- [x] `docs/benchmarks/README.md` e TODO atualizados

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Ícone parado desde o início? | Custo zero, mas sem movimento não se vê na hora que o clique pegou | Não: 5 voltas cobrem a maioria das cargas |
| 2 | Quantas voltas? | 3 (some cedo numa carga comum), 5, 10 | 5: a maioria das páginas termina antes; uma carga longa custa no máximo 5 s de animação |

## 11. Homologação

- [ ] No Windows, abrir um site e ver o ícone girar na aba
- [ ] Numa página lenta (ou no Tor), ver o ícone parar depois de ~5 s e o favicon voltar quando a carga terminar
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-06 | Criação, implementação e medição (rotina diária de RAM e CPU) |
