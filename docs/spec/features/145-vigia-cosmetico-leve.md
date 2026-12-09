# FEAT-145 — Vigia cosmético lê só o elemento que trocou de classe

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/145-vigia-cosmetico-leve` |
| **Requisitos** | RNF-PERF-01, RF-ADB-02 (de `docs/spec/01-requisitos.md`) |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 (rotina diária de RAM e CPU) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de RAM e CPU · 2026-12-09 |

## 1. Problema

O script cosmético de cada página (BUG-004) vigia o DOM para pedir CSS de anúncio para ids, classes e links novos. Ele usava o `DOMMonitor` do Ghostery, que, a cada troca de `class`, `id` ou `href` num elemento, relia **o elemento e tudo o que há dentro dele** (`querySelectorAll` na subárvore inteira). Os sites trocam classes o tempo todo: o `<body>` ganha `scrolled` ao rolar, o player de vídeo esconde e mostra os controles, um modal abre. Numa página grande, cada troca no `<body>` relia a página inteira. Numa página de 5.500 elementos que troca a classe do `<body>` 2 vezes por segundo e a de um player 5 vezes por segundo, a página gastava 550 ms de CPU a cada 20 s; sem o vigia, 135 ms.

## 2. Objetivo e fora de escopo

**Objetivo:** uma troca de atributo lê só o elemento que mudou, porque nada dentro dele mudou. Um nó novo continua lido com tudo o que veio dentro. O CSS que chega é o mesmo de antes.

**Fora de escopo:**
- Mudar quais regras cosméticas valem ou como o CSS é montado no processo principal.
- Parar de vigiar abas de fundo: a página de fundo que muda o DOM também pode mostrar anúncio novo.

## 3. Histórias de usuário

- Como **usuário em sites pesados (portais, feeds, YouTube)**, quero que o bloqueador não gaste processador relendo a página a cada rolagem ou movimento do mouse.
- Como **usuário**, quero que os anúncios que aparecem depois da carga continuem escondidos.

## Por que vale a pena

Candidatos avaliados (todos medidos no mesmo contêiner, build de produção, sem ferramenta conectada):

| Candidato | Medição | Decisão |
|---|---|---|
| Mandar à interface só as abas que mudaram, em vez do estado da janela inteira | 20 navegações na aba da frente: com 1 aba, interface 250 ms; com 30 abas, 360–370 ms (estado de 3,5 → 71 KB). +110 ms em 20 navegações não paga um protocolo de diferenças | Descartado (abaixo do que se sente) |
| Aba de fundo tocando som enquanto se usa outra | O Glove não gasta nada: principal 10–20 ms em 20 s, interface 0, com ou sem som | Descartado (nada a cortar) |
| Memória do principal depois de 200 páginas visitadas | Heap 13,2 → 14,6 MB, sem crescer depois; nenhum vazamento | Descartado (nada a cortar) |
| **Vigia cosmético lendo só o elemento que mudou** | Página grande que troca classes: 550 → 160 ms de CPU da página em 20 s | **Escolhido** |

- **Uso real:** todo site com o bloqueador ligado tem o vigia, e trocar classes no `<body>` ou num container grande é comum (cabeçalho ao rolar, player, menus, modais). O custo é da própria aba, a que se está usando.
- **Ajuda de fato:** menos processador (e bateria) em sites pesados enquanto se rola ou se assiste a um vídeo. Para verificar, abrir o gerenciador de tarefas do Glove num portal de notícias e rolar: a CPU da aba fica menor.
- **Viável:** um arquivo novo no script cosmético, sem dependência nova (sai a dependência direta de `@ghostery/adblocker-content`, que segue vindo com o `@ghostery/adblocker-electron`).
- **Não trivial:** é uma área nova (o processo da página), não mais um evento coalescido para a interface.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Um elemento com filhos | Ele troca de classe | Só as classes, id e link dele são lidos; os filhos, não | unitário |
| CA-02 | A página | Um bloco novo entra no DOM | Ele e tudo o que veio dentro são lidos | unitário |
| CA-03 | Um id, classe ou link já pedido | Aparece de novo | Não vai de novo ao Glove | unitário |
| CA-04 | Uma página com uma regra genérica de anúncio (`##.ad-slot`, `##.advertisement.leaderboard`) | Depois da carga entra um bloco com o anúncio dentro, e um elemento que já existia ganha a classe do anúncio | Os dois ficam escondidos | E2E |
| CA-05 | Uma página grande que troca classes no `<body>` e num player | 20 s parada, sem ferramenta conectada | A CPU do processo da página cai na mediana de 3 rodadas | benchmark (manual) |

## 5. Comportamento e interface

**Fluxo principal**
1. Com o DOM pronto, o script lê a página inteira uma vez e pede o CSS dos ids, classes e links que achou (como antes).
2. Daí em diante, o `MutationObserver` junta os elementos que mudaram: o alvo de uma troca de `class`, `id` ou `href` sozinho, e os nós novos com o que há dentro.
3. Depois de 25 ms sem mudança (ou no máximo 1 s, ou na hora com mais de 512 elementos esperando), lê os elementos juntados e pede o CSS só do que ainda não pediu. Os mesmos números do Ghostery.

**Estados de erro:** não se aplica (o pedido de CSS é o mesmo de antes).

**Acessibilidade e textos:** nenhuma mudança.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `preload` | `src/preload/blocker/dom-features.ts` (novo) | O que mudou num lote de mutações, os ids/classes/links deles e o que já foi pedido |
| `preload` | `src/preload/blocker/index.ts` | Observa o DOM e agrupa os lotes, no lugar do `DOMMonitor` |
| testes | `dom-features.test.ts`, `tests/e2e/cosmetic-dom.spec.ts`, `tests/benchmark/class-changes.spec.ts` | CA-01 a CA-05 |

O canal `glove-cosmetic:features` e a validação no processo principal não mudam.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não |
| Expõe algo novo à página web ou à UI via IPC? | Não: o mesmo canal, com o mesmo conteúdo; o script segue no mundo isolado |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Memória: nada. CPU da página: medida com `class-changes.spec.ts` |
| Algum dado pode ir para log? Qual? | Não |

**Medição** (contêiner Linux x64, Xvfb, build de produção, sem ferramenta conectada, 3 rodadas; página com 500 cartões de notícia e um player de 800 elementos, ~5.500 elementos; troca a classe do `<body>` a cada 500 ms e a do player a cada 200 ms):

```sh
npm run build && GLOVE_MEASURE=classes xvfb-run -a npx playwright test -c playwright.benchmark.config.ts class-changes
```

| | CPU da página (ms em 20 s) |
|---|---|
| Antes (`DOMMonitor`) | 550 / 580 / 550 (mediana 550) |
| Sem vigia nenhum (só para comparar) | 140 / 130 |
| **Depois** | 170 / 160 / 160 (mediana 160) |
| Mesma página sem trocar classes | 0 / 0 / 0 |

O vigia passou de ~415 ms para ~25 ms dos 20 s; o resto é o próprio Chromium recalculando o estilo da página.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-03 | `collectChanged`, `featuresOf`, `KnownFeatures` | `src/preload/blocker/dom-features.test.ts` |
| CA-04 | bloco novo e troca de classe escondidos | `tests/e2e/cosmetic-dom.spec.ts` |
| CA-05 | medição manual | `tests/benchmark/class-changes.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `preload`: vigia próprio, lendo só o elemento numa troca de atributo
- [x] Testes CA-01 a CA-04
- [x] Medição antes e depois (CA-05)
- [x] `docs/benchmarks/README.md` e TODO atualizados

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Corrigir no Ghostery ou ter um vigia próprio? | Esperar uma versão nova do Ghostery; ou um vigia pequeno aqui | Vigia próprio: ~110 linhas, e o Glove só usa os ids/classes/links (não a parte de "elementos" do `DOMMonitor`). Vale propor a correção ao Ghostery depois |
| 2 | Parar de vigiar abas de fundo? | Menos CPU, mas um anúncio novo numa aba de fundo apareceria ao voltar | Não: a FEAT-095 já congela as abas de fundo paradas |

## 11. Homologação

- [ ] No Windows, abrir um portal de notícias e o YouTube e conferir que os anúncios seguem escondidos
- [ ] Rolar um portal com o gerenciador de tarefas do Glove aberto e ver a CPU da aba
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-09 | Criação, implementação e medição (rotina diária de RAM e CPU) |
