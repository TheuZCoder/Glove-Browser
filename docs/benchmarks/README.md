# Benchmark de recursos

Mede quanto o Glove gasta de memória e CPU, e quanto demora para abrir (RNF-PERF-01, [FEAT-037](../spec/features/037-benchmark-de-recursos.md)). Toda melhoria de leveza é medida contra a linha de base desta pasta.

## Como rodar

```sh
npm run filters:build   # uma vez: o benchmark mede o motor de filtros real
npm run benchmark       # build de produção + cenários (cerca de 1 minuto)
```

No Linux sem tela, use `xvfb-run -a npm run benchmark`.

O relatório sai em `out/benchmark/report.json` e `out/benchmark/report.md`. Para comparar com uma execução anterior **da mesma máquina** e falhar se algo piorar mais de 10%:

```sh
GLOVE_BENCHMARK_BASELINE=docs/benchmarks/linha-de-base-linux-x64.json npm run benchmark
```

Para medir o efeito de uma opção do Chromium antes de adotá-la:

```sh
GLOVE_BENCHMARK_ARGS="--js-flags=--optimize-for-size" npm run benchmark
```

Números de máquinas diferentes não se comparam. A linha de base daqui serve para comparar execuções no mesmo tipo de ambiente e para ver a proporção entre os cenários.

## Método

- Build de produção (`out/`) no Electron real, perfil novo a cada cenário, listas de filtros embutidas.
- **Sem ferramenta conectada** ([FEAT-063](../spec/features/063-benchmark-sem-ferramenta.md)): o Glove abre como o usuário abre, sem DevTools nem inspetor. O benchmark roda funções no processo principal por um gancho `-r` (`tests/fixtures/benchmark-probe.cjs`), que escuta só em `127.0.0.1` e pede um segredo gerado a cada abertura. Com o Playwright conectado, toda aba contava como visível e o processo principal carregava o inspetor.
- Páginas servidas localmente: um artigo simples (60 parágrafos, 100 links, um script pequeno). Cada aba abre num site diferente (`site0.test`, `site1.test`...), então cada uma ganha seu processo, como na navegação real. Nada sai para a internet.
- **Memória:** soma de todos os processos do Glove (`app.getAppMetrics()`). No Linux é a **PSS** lida de `/proc/<pid>/smaps_rollup`, que divide as páginas compartilhadas entre os processos. No Windows é a memória privada. Somar o conjunto de trabalho (RSS) contaria as bibliotecas compartilhadas uma vez por processo, e quase dobraria o total.
- Espera 5 s depois de carregar e usa a mediana de 3 leituras, com 1 s entre elas.
- **Partida:** do pedido de abrir o processo até a barra de endereço aceitar texto, mediana de 5 aberturas.
- **Carga de JavaScript:** uma página roda sempre o mesmo trabalho (200 mil objetos, ordenação, JSON, texto e 2 mil elementos no DOM); a primeira rodada aquece o JIT e o resultado é a mediana das 7 seguintes. Serve para ver o custo de CPU de uma opção.
- **CPU ociosa:** segundos de CPU gastos por todos os processos em 10 s sem interação, com 10 abas carregadas, em % de um núcleo. **Despertares:** quantas vezes por segundo os processos acordam a CPU; é o que pesa na bateria.
- **Suspensas:** usa a opção de teste que suspende abas em segundo plano depois de 1 s. Ficam 9 suspensas e a da frente carregada.

## Linha de base: 2026-11-27 (sem ferramenta conectada)

[`linha-de-base-linux-x64.json`](linha-de-base-linux-x64.json). Mesmo tipo de contêiner da linha de base anterior (Linux x64, 4 núcleos, Electron 45.4.1, `xvfb`), commit da `develop` depois do PR #101. Duas execuções seguidas variaram menos de 1% na memória.

| Cenário | Resultado | Processos | Com Playwright (mesmo dia) |
|---|---:|---:|---:|
| Partida até a barra de endereço utilizável | 417 ms | — | 441 ms |
| Memória com 1 aba (nova guia) | 311,4 MB | 4 | 342,6 MB |
| Memória com 10 abas carregadas | 429,3 MB | 14 | 484 MB |
| CPU ociosa com 10 abas (média de 10 s) | 0,4% | 14 | 0,1% |
| Despertares de CPU com 10 abas ociosas | 12 /s | 14 | 3 /s |
| Memória com 10 abas, 9 suspensas | 324,5 MB | 5 | 359 MB |
| Memória com 30 abas carregadas | 677,1 MB | 34 | 759,9 MB |
| Carga de JavaScript na página (mediana de 7) | 111 ms | — | 113 ms |

Memória por tipo de processo (MB):

| Cenário | Browser (principal) | GPU | Tab (UI e páginas) | Utility (rede) |
|---|---:|---:|---:|---:|
| 1 aba (nova guia) | 110 | 93 | 82 | 27 |
| 10 abas carregadas | 109 | 88 | 206 | 25 |
| 10 abas, 9 suspensas | 114 | 92 | 91 | 28 |
| 30 abas carregadas | 124 | 90 | 433 | 25 |

- Tirar a ferramenta tirou de 31 a 83 MB da medida. Os números de antes de 2026-11-27 não se comparam com os de agora.
- Os despertares subiram de 3 para 12 por segundo: sem o DevTools, cada aba de fundo acorda uma vez por segundo, o ritmo que o Chromium dá às abas ocultas. Antes isso ficava escondido.
- Com 1 aba, cerca de 145 MB da soma são o código do próprio binário do Electron, dividido entre os processos (lido do `smaps`). Não dá para cortar sem compilar outro Electron. A GPU daqui é desenhada por software (llvmpipe, ~68 MB); numa máquina com placa de vídeo o número muda.

## Linha de base anterior: 2026-11-24 (com Playwright conectado)

Contêiner Linux x64 de nuvem, 4 núcleos, Electron 45.4.1, tela virtual (`xvfb`, GPU por software), commit da `develop` depois do PR #42. Três execuções seguidas variaram menos de 1% na memória.

| Cenário | Resultado | Processos | Meta 1.0 (`00-visao.md`) |
|---|---:|---:|---|
| Partida até a barra de endereço utilizável | 383 ms | — | ≤ 1,5 s ✅ |
| Memória com 1 aba (nova guia) | 339 MB | 4 | ≤ 250 MB ❌ |
| Memória com 10 abas carregadas | 466 MB | 14 | — |
| CPU ociosa com 10 abas (média de 10 s) | 0,1% | 14 | — |
| Despertares de CPU com 10 abas ociosas | 3 /s | 14 | — |
| Memória com 10 abas, 9 suspensas | 353 MB | 5 | ≤ 40% de 10 abas sem suspensão ❌ (76%) |
| Memória com 30 abas carregadas | 726 MB | 34 | — |
| Carga de JavaScript na página (mediana de 7) | 107 ms | — | — |

Memória por tipo de processo (MB):

| Cenário | Browser (principal) | GPU | Tab (UI e páginas) | Utility (rede) |
|---|---:|---:|---:|---:|
| 1 aba (nova guia) | 117 | 98 | 94 | 31 |
| 10 abas carregadas | 110 | 92 | 236 | 27 |
| 10 abas, 9 suspensas | 122 | 96 | 104 | 32 |
| 30 abas carregadas | 130 | 94 | 475 | 27 |

## O que os números dizem

- **O custo fixo domina.** Com uma aba só, o Glove já usa 339 MB. Cada aba carregada a mais custa cerca de 14 MB (de 1 para 10 abas, +126 MB; de 10 para 30, +261 MB).
- **A suspensão funciona:** devolve 112 MB dos 126 MB que as 9 abas custavam (cerca de 90%). A meta de "≤ 40% da sessão sem suspensão" não fecha porque compara com o total, que inclui o custo fixo. Ela precisa ser recalibrada para o custo por aba.
- **Processo principal (117 MB):** inclui os dois motores do Ghostery na memória (bloqueio e classificador de rastreadores). É o alvo da melhoria 2.
- **UI do navegador (~94 MB):** com uma aba, o único processo `Tab` é a interface React (a nova guia é desenhada por ela). É um alvo grande e ainda não tem melhoria proposta.
- **GPU (~95 MB):** aqui a GPU é emulada por software (`xvfb`). Numa máquina com GPU de verdade o número muda; vale medir no Windows e no Linux com tela.
- **CPU ociosa é quase zero** (0,1% e 3 despertares por segundo com 10 abas): `backgroundThrottling` e a ausência de tarefas periódicas fazem efeito.

## O que já foi medido e descartado (2026-11-24)

Antes de mexer no código, cada ideia foi medida. As que não pagaram o custo ficaram de fora:

| Ideia | Resultado | Decisão |
|---|---|---|
| Tirar o segundo motor do Ghostery (classificador de rastreadores) | Carregado, ele ocupa ~5 MB; o motor de bloqueio, ~14 MB (`FiltersEngine.deserialize` medido no Node) | Mantido: 1,5% do total não paga a perda de precisão no contador |
| `--enable-low-end-device-mode` | Sem efeito (339 MB com 1 aba) | Descartado |
| `--enable-features=NetworkServiceInProcess` | Sem efeito: o serviço de rede continua num processo próprio | Descartado |
| `--js-flags=--optimize-for-size` | Em duas execuções de cada lado: −3 a −5 MB com 1 aba (~1%), quase tudo no processo principal. A carga de JavaScript foi de 100 para 153 ms (+53%) e a partida de ~375 para ~425 ms | Descartado: o custo de CPU é muito maior que a economia |

Também foi conferido:

- O Glove só roda os processos mínimos: principal, GPU, serviço de rede, interface e um por página. Não há processo reserva (_spare renderer_) nem cache de voltar páginas (_back/forward cache_): ao voltar, `pageshow.persisted` é `false`.
- O heap de JavaScript da interface tem ~3 MB e 167 elementos. Os ~94 MB do processo dela são o custo base de um renderer do Chromium, não do React.
- O heap de JavaScript do processo principal tem ~9 MB usados, mais ~13 MB de motores de filtro fora do heap.
- Até 2026-11-24, o Playwright abria o Electron com `--inspect` e `--remote-debugging-port`. A FEAT-063 tirou isso, e a diferença foi maior que a esperada (seção de 2026-11-27).

## Medido em 2026-11-28 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner, `develop` depois do PR #132, Electron 45.5.0. Nesse dia, 1 aba deu 332 MB e 10 abas 453 MB (Electron e features novas desde a linha de base de 2026-11-27).

| Ideia | Resultado | Decisão |
|---|---|---|
| Sonda de fingerprinting sem ler os protótipos do WebGL até a página criar um contexto ([FEAT-082](../spec/features/082-sonda-webgl-sob-demanda.md)) | Mediana de 3 rodadas alternadas: 30 abas 696,3 → 674,0 MB, 10 abas 453,5 → 446,7 MB; o resto no ruído | Adotado |
| Custo dos scripts das abas, medido tirando cada um | Script de página (escudo, fingerprinting, GPC): ~0,9 MB por aba, quase todo da leitura do WebGL; script cosmético: ~0,3 MB por aba | Só o WebGL valia mexer |
| `--disable-renderer-backgrounding` | Os despertares das abas de fundo vão de 1/s para 0 (12 → 3/s com 10 abas), sem mudar a CPU ociosa (0,1%) | Descartado: tira a prioridade baixa das abas de fundo, que deixa a da frente responder primeiro quando a CPU aperta |
| Congelar as abas de fundo pelo ciclo de vida do Chromium ([FEAT-095](../spec/features/095-congelar-abas.md)), medido com `GLOVE_MEASURE=freeze` em `background-freeze.spec.ts`: 10 abas com temporizador e worker, 9 de fundo | CPU 24,4% → 4,3%, despertares 19 → 10/s, memória 454,8 → 450,9 MB; ligar o depurador, congelar e soltar: menos de 1 ms por aba | Adotado (5 min no Equilíbrio, 1 min no Economia) |
| Fundo da nova guia com `radial-gradient` no lugar de `filter: blur(90px)` ([FEAT-097](../spec/features/097-fundo-sem-blur.md)), só a nova guia, 2 rodadas | CPU redimensionando a janela 57,6% → 24,2%, memória 310,4 → 294,1 MB, GPU igual | Adotado |
| Páginas internas sob demanda (`React.lazy` de `FullPageView`, item 15 de [PROPOSTAS-MELHORIAS.md](../PROPOSTAS-MELHORIAS.md)), 3 rodadas de cada | O pacote inicial da UI cai de 358 para 311 KB (as páginas são só 50 KB; React e ícones pesam mais). Medianas: partida 339 → 345 ms, nova guia 295,6 → 295,2 MB, renderer da UI 64,3 → 63,4 MB, tudo dentro do ruído | Descartado: não paga o atraso na primeira abertura de cada página nem o código a mais |
| `IntensiveWakeUpThrottling` com 1 s de carência, `--disable-background-timer-throttling` | Sem efeito nos despertares: a página de teste não tem temporizador; o 1/s vem do processo da aba em segundo plano | Descartado |

## Medido em 2026-11-29 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner, `develop` depois do PR #153. Medição nova, fora da suíte de sempre: [`page-requests.spec.ts`](../../tests/benchmark/page-requests.spec.ts) carrega 5 vezes (depois de uma de aquecimento) uma página com 300 imagens pequenas, cada vez com nomes novos para nada vir do cache, e conta a CPU do processo principal e do serviço de rede:

```sh
npm run build && GLOVE_MEASURE=requests xvfb-run -a npx playwright test -c playwright.benchmark.config.ts page-requests
```

| Ideia | Resultado | Decisão |
|---|---|---|
| `onHeadersReceived` só para documentos (filtro `types: ['mainFrame', 'subFrame']` do Electron no `RequestGate`): o Ghostery só mexe na CSP de documentos, e a CSP do JavaScript desligado também é de documento, então as respostas de imagens, scripts e XHR deixariam de ir ao processo principal e voltar | 3 rodadas alternadas, mediana de cada: processo principal 340 / 340 / 340 ms antes, 380 / 350 / 320 ms depois; serviço de rede 290 / 310 / 320 ms antes, 370 / 320 / 280 ms depois; tempo de carga 2,3 a 2,5 s dos dois lados | Descartado: ganho no ruído |

O que a medição mostrou, para não procurar de novo no mesmo lugar:

- Um perfil de CPU do JavaScript do processo principal durante as cargas (`node:inspector`) deu só ~45 ms de JavaScript por carga de 300 pedidos, ~0,15 ms por pedido, somando bloqueador (`onBeforeRequest` do Ghostery, ~11 ms), cabeçalhos (`Referer` e GPC, ~4 ms) e respostas (~4 ms). O resto dos ~340 ms é código nativo do Chromium no processo principal (navegação e carga dos recursos), que o Glove não controla.
- A CPU do processo principal sobe um pouco a cada carga na mesma aba (290 → 410 ms em 5 cargas), mas o JavaScript do Glove não acompanha: é do próprio Chromium.

## Medido em 2026-11-30 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner, `develop` depois do PR #176. Medição nova, fora da suíte de sempre: [`hidden-window.spec.ts`](../../tests/benchmark/hidden-window.spec.ts) abre 10 abas, esconde a janela (as abas congelam, FEAT-103) e conta, num minuto parado, a CPU do processo principal e as vezes que as threads dele acordaram (`voluntary_ctxt_switches` de `/proc`):

```sh
npm run build && GLOVE_MEASURE=hidden xvfb-run -a npx playwright test -c playwright.benchmark.config.ts hidden-window
```

| Ideia | Resultado | Decisão |
|---|---|---|
| Orçamento de CPU (FEAT-053) parado enquanto nenhuma página está acordada ([FEAT-126](../spec/features/126-orcamento-de-cpu-com-janela-escondida.md)): com a janela escondida, ele seguia medindo as abas congeladas a cada 10 s | 5 rodadas alternadas: CPU do principal 100 ms em todas antes, 80 / 80 / 90 / 80 / 80 ms depois (mediana −20%); despertares 395 → 353 por minuto na mediana, no ruído (277 a 493 dos dois lados) | Adotado |

O que a medição mostrou: com a janela escondida e tudo congelado, o principal já fica quase parado (~0,15% de um núcleo). A thread do Node acorda ~0,3 vez por segundo (orçamento de CPU a cada 10 s, pressão de memória a cada 30 s); o resto é do próprio Chromium. Uma medição do orçamento custa ~0,6 ms com 10 abas.

## Medido em 2026-12-01 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner, `develop` depois do PR #192. Medição nova, fora da suíte de sempre: [`frame-navigation.spec.ts`](../../tests/benchmark/frame-navigation.spec.ts) abre uma página com um quadro de outro site que troca o próprio endereço com `history.replaceState` 20 vezes por segundo (como um carrossel ou um anúncio que gira) e conta, em 20 s parado, a CPU do processo principal e a da interface:

```sh
npm run build && GLOVE_MEASURE=frames xvfb-run -a npx playwright test -c playwright.benchmark.config.ts frame-navigation
```

| Ideia | Resultado | Decisão |
|---|---|---|
| Carregamento e navegação sem recarregar só do documento principal ([FEAT-128](../spec/features/128-carregamento-so-do-documento-principal.md)): cada troca do quadro chegava como `did-start-loading`, `did-navigate-in-page` e `did-stop-loading`, e o Glove atualizava a aba, gravava a visita duas vezes no SQLite e mandava o estado à interface (100 envios em 5 s) | Antes (3 rodadas): principal 910 / 950 / 900 ms, interface 550 / 560 / 540 ms. Só filtrar `did-navigate-in-page`: principal 830 ms, interface 570 ms (o par de carregamento seguia acordando tudo). Com o par filtrado também (5 rodadas): principal 470 / 470 / 460 / 460 / 440 ms, interface 0 / 0 / 0 / 0 / 10 ms | Adotado: principal −49%, interface −100% na mediana |

## Medido em 2026-12-04 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner, `develop` depois do PR #192 (FEAT-128 ainda fora). Medição nova, fora da suíte de sempre: [`hidden-panels.spec.ts`](../../tests/benchmark/hidden-panels.spec.ts) abre 10 abas e o gerenciador de tarefas (que lê os números a cada 2 s), esconde a janela e conta, num minuto parado, a CPU do processo principal e da interface:

```sh
npm run build && GLOVE_MEASURE=hidden-panels xvfb-run -a npx playwright test -c playwright.benchmark.config.ts hidden-panels
```

| Ideia | Resultado | Decisão |
|---|---|---|
| Leituras periódicas das páginas internas (gerenciador de tarefas, "O que o Glove enviou", "Quem te segue", diário de permissões, abas guardadas) só com a interface visível ([FEAT-129](../spec/features/129-leituras-paradas-com-a-janela-escondida.md)): a FEAT-103 congela as abas, mas a interface seguia lendo | 3 rodadas alternadas: principal 140 / 140 / 150 ms antes, 90 / 90 / 90 ms depois (mediana −36%); interface 70 / 80 / 80 ms antes, 40 / 50 / 30 ms depois (mediana 80 → 40 ms, −50%) | Adotado |

Com a janela escondida e o gerenciador aberto, o principal volta ao ritmo de quando nenhuma página interna está aberta (~80–90 ms por minuto, FEAT-126). Memória: nada muda.

## Medido em 2026-12-04 (rotina diária de RAM e CPU, 2ª)

Mesmo tipo de contêiner, `develop` depois do PR #201. Medição nova, fora da suíte de sempre: [`blocked-burst.spec.ts`](../../tests/benchmark/blocked-burst.spec.ts) abre 30 abas, e a da frente pede 20 rastreadores por segundo (barrados pelo bloqueador, ~400 em 20 s); conta, em 20 s, a CPU do processo principal e da interface:

```sh
npm run build && GLOVE_MEASURE=blocked-burst xvfb-run -a npx playwright test -c playwright.benchmark.config.ts blocked-burst
```

| Ideia | Resultado | Decisão |
|---|---|---|
| Memorizar as abas na interface (`React.memo` no `TabItem` e abas iguais reaproveitadas do estado anterior) | 3 rodadas: interface 420 / 400 / 440 ms, contra 440 / 450 / 370 ms antes | Descartado: o React é pouco do custo de cada envio |
| Contadores (`background` do `StatePublisher`) a cada 500 ms, não 250 | Principal 500 / 480 / 550 ms, interface 250 / 250 / 280 ms | Superado pelo de 1 s |
| Contadores a cada 1 s ([FEAT-131](../spec/features/131-contadores-uma-vez-por-segundo.md)) | Principal 540 / 520 / 460 → 400 / 440 / 510 ms (mediana −15%, perto do ruído); interface 440 / 450 / 370 → 170 / 160 / 190 ms (mediana −61%) | Adotado |

Sem a página de rastreadores, as 30 abas paradas gastam 20 ms no principal e 0 na interface. Cada envio custa à interface ~5–8 ms, quase tudo do Chromium redesenhando e recebendo o estado, não do JavaScript.

## Medido em 2026-12-05 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner, `develop` depois do PR #205. Medição nova, fora da suíte de sempre: [`title-changes.spec.ts`](../../tests/benchmark/title-changes.spec.ts) abre uma página que troca o próprio título 10 vezes por segundo (como um chat que pisca, um placar ou um letreiro) e conta, em 20 s parado, a CPU do processo principal e da interface:

```sh
npm run build && GLOVE_MEASURE=titles xvfb-run -a npx playwright test -c playwright.benchmark.config.ts title-changes
```

| Ideia | Resultado | Decisão |
|---|---|---|
| Trocas de título em rajada (menos de 1 s depois da anterior) vão à interface com urgência `background`, no máximo uma vez por segundo; a primeira segue em um quadro ([FEAT-133](../spec/features/133-titulo-que-muda-sem-parar.md)) | 3 rodadas: principal 190 / 170 / 180 ms antes, 130 / 100 / 90 ms depois (mediana 180 → 100, −44%); interface 500 / 490 / 530 ms antes, 60 / 60 / 60 ms depois (mediana 500 → 60, −88%) | Adotado |
| Além disso, não gravar no histórico os títulos da rajada | Principal 80 / 80 / 80 ms (~0,1 ms por gravação no SQLite) | Descartado: perderia o último título da rajada, ou exigiria gravar depois com mais estado |

## Medido em 2026-12-06 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner (GPU por software), `develop` depois do PR #214. Medição nova, fora da suíte de sempre: [`loading-spinner.spec.ts`](../../tests/benchmark/loading-spinner.spec.ts) abre uma aba cuja imagem o servidor nunca entrega (a aba fica carregando, com o ícone girando) e conta, em 20 s, a CPU do processo principal, da interface e da GPU:

```sh
npm run build && GLOVE_MEASURE=spinner xvfb-run -a npx playwright test -c playwright.benchmark.config.ts loading-spinner
```

| Ideia | Resultado | Decisão |
|---|---|---|
| Ícone em `steps(8)`, sem fim | Interface 260 → 160 ms, GPU 280 → 170 ms (medianas) | Superado: o Chromium segue acordando a cada quadro enquanto a animação existe |
| `1,2s steps(4)`, sem fim, ou `steps(8)` nos filhos do SVG (fora do compositor) | Interface 140 e 160 ms, GPU 140 e 170 ms | Superado, pelo mesmo motivo |
| Ícone em 8 passos que para depois de 5 voltas ([FEAT-136](../spec/features/136-icone-de-carregando-leve.md)) | 3 rodadas: interface 240 / 260 / 290 → 30 / 20 / 20 ms; GPU 270 / 280 / 290 → 20 / 30 / 20 ms (sem animação: 0 / 0 / 0 e 0 / 10 / 0). Nos primeiros 4,5 s, interface 60 → 50 ms e GPU 70 → 40 ms (medianas) | Adotado |

## Medido em 2026-12-07 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner (GPU por software), `develop` depois do PR #217. Medição nova, fora da suíte de sempre: [`blinking-caret.spec.ts`](../../tests/benchmark/blinking-caret.spec.ts) abre o Glove na nova guia, como ele abre (foco na busca, cursor à vista), espera 5 s e conta, em 60 s parado, a CPU do processo principal, da interface e da GPU, e quantas vezes por segundo a interface acorda:

```sh
npm run build && GLOVE_MEASURE=caret xvfb-run -a npx playwright test -c playwright.benchmark.config.ts blinking-caret
```

| Ideia | Resultado | Decisão |
|---|---|---|
| Cursor de texto da interface parado (`caret-animation: manual` no `:root`, [FEAT-139](../spec/features/139-cursor-sem-piscar.md)) | 3 rodadas: interface 140 / 120 / 100 → 10 / 0 / 20 ms (mediana 120 → 10); GPU 100 / 90 / 100 → 0 / 0 / 0 ms (mediana 100 → 0); principal 50 → 50 ms; a interface acordava 8 vezes por segundo, agora 0. Memória: nada | Adotado |

Com 10 abas de sites carregadas e a da frente sendo uma página da web, a interface já ficava em 0: o cursor só pisca quando um campo da interface tem o foco. Mas é exatamente o estado da nova guia, a tela mais vista, e da barra de endereço enquanto se digita.

## Medido em 2026-12-08 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner (GPU por software), `develop` depois do PR #223. Medição nova, fora da suíte de sempre: [`favicon-changes.spec.ts`](../../tests/benchmark/favicon-changes.spec.ts) abre uma página que troca o próprio ícone (`data:image/svg+xml`, como um `canvas.toDataURL()`) 10 vezes por segundo e conta, em 20 s, a CPU do processo principal e da interface:

```sh
npm run build && GLOVE_MEASURE=favicons xvfb-run -a npx playwright test -c playwright.benchmark.config.ts favicon-changes
```

| Ideia | Resultado | Decisão |
|---|---|---|
| Trocas de ícone em rajada (<1 s) vão à interface como `background`, a mesma regra dos títulos ([FEAT-142](../spec/features/142-icone-que-muda-sem-parar.md)) | 3 rodadas: interface 620 / 660 / 700 → 90 / 90 / 80 ms (mediana 660 → 90); principal 210 / 220 / 240 → 140 / 140 / 120 ms (mediana 220 → 140). Memória: nada | Adotado |

## Medido em 2026-12-09 (rotina diária de RAM e CPU)

Mesmo tipo de contêiner (GPU por software), `develop` depois do PR #227. Medição nova, fora da suíte de sempre: [`class-changes.spec.ts`](../../tests/benchmark/class-changes.spec.ts) abre uma página grande (500 cartões de notícia e um player de 800 elementos, ~5.500 elementos) que troca a classe do `<body>` a cada 500 ms (cabeçalho ao rolar) e a do player a cada 200 ms (controles que somem) e conta, em 20 s, a CPU do processo da página:

```sh
npm run build && GLOVE_MEASURE=classes xvfb-run -a npx playwright test -c playwright.benchmark.config.ts class-changes
```

| Ideia | Resultado | Decisão |
|---|---|---|
| Vigia cosmético próprio que, numa troca de atributo, lê só o elemento que mudou; o `DOMMonitor` do Ghostery relia tudo o que há dentro dele ([FEAT-145](../spec/features/145-vigia-cosmetico-leve.md)) | 3 rodadas: página 550 / 580 / 550 → 170 / 160 / 160 ms (mediana 550 → 160, −71%). Sem vigia nenhum: 140 / 130 ms. Memória: nada | Adotado |
| Mandar à interface só as abas que mudaram | 20 navegações na aba da frente: interface 250 ms com 1 aba, 360–370 ms com 30 (o estado vai de 3,5 a 71 KB); principal 620 → 650–690 ms | Descartado: +110 ms em 20 navegações não paga um protocolo de diferenças |
| Aba de fundo tocando som | O Glove não gasta nada com ela (principal 10–20 ms em 20 s, interface 0) | Nada a cortar |
| Memória do principal depois de 200 páginas na mesma aba | Heap 13,2 → 14,6 MB e parado depois; processo 185 → 188 MB | Sem vazamento |

## Medido em 2026-11-29 (3ª rodada de propostas)

Item 11 de [PROPOSTAS-RODADA-3.md](../PROPOSTAS-RODADA-3.md): a interface em Preact (`preact/compat` 11.2.0, por apelido no `electron.vite.config.ts`, sem mudar nenhum componente) contra o React 19 de sempre. O Glove abriu 7 vezes de cada jeito, num perfil novo e sem ferramenta conectada (`UnattachedGlove`). Em cada abertura, a medição esperou 5 s depois da interface aparecer e leu a memória de trabalho do processo da interface e o heap de JavaScript dela (`performance.memory`).

| Ideia | Resultado (medianas) | Decisão |
|---|---|---|
| Interface em Preact | Pacote da UI 364 → 154 KB; heap de JavaScript 2,7 → 1,8 MB; processo da interface 129 → 134 MB (as 7 aberturas de cada lado ficaram entre 124 e 135 MB); partida até a interface no ruído (as aberturas variaram de 420 a 1.500 ms) | Descartado: o ganho de memória fica abaixo dos 2 MB combinados, e o processo inteiro não mudou além do ruído. Uma dependência nova não se paga |

O processo da interface é quase todo o próprio Chromium (Blink, V8, GPU): o código do React é menos de 1 MB do heap.

Item 12: a linha do tempo da partida. Marcas de tempo temporárias em `start()` (`src/main/index.ts`), no motor do bloqueador e no `did-finish-load` da interface, com o build de produção, perfil já usado e sem ferramenta conectada, em 4 aberturas:

| Trecho | Tempo |
|---|---|
| Processo aberto até `app.whenReady()` | ~110–160 ms (carga do Electron e dos módulos; ler as preferências termina antes, ~4 ms antes do `ready`) |
| `ready` até a janela criada (tudo de `start()`) | 35–55 ms, dos quais a janela leva ~17 ms, `hardenSession` ~5 ms e o resto 1–2 ms cada |
| Motor do bloqueador pronto (ler 7 MB e desserializar, ~20–24 ms no processo principal) | ~240–300 ms desde o processo aberto |
| Interface carregada (`did-finish-load`) | ~250–310 ms desde o processo aberto |

| Ideia | Resultado | Decisão |
|---|---|---|
| Adiar o que não é preciso para a primeira janela (histórico de rastreadores, faxina de sites, agenda das listas, atualizações) | Somam menos de 3 ms do trecho de 35–55 ms | Descartado: dentro do ruído |
| Começar a ler o motor do bloqueador antes do `ready`, em paralelo com o Electron | Motor pronto em 0,248/0,241/0,259 s sem e 0,266/0,249/0,266 s com, em 3 aberturas de cada | Descartado: a leitura não é o gargalo; o processo principal está ocupado com a janela nesse tempo |

A partida é quase toda do Chromium: o Electron até o `ready` e o processo da interface. O código do Glove em `start()` é menos de 1/6 do total, e o bloqueador já fica pronto junto da interface, antes de qualquer página da web.

## Medido em 2026-11-30 (4ª rodada de propostas)

Item 12: o V8 econômico (`--js-flags=--optimize-for-size`) no perfil Economia. Build de produção, listas de filtros reais, `GLOVE_BENCHMARK_ARGS="--js-flags=--optimize-for-size"`, duas rodadas de cada lado na mesma máquina (4 núcleos, Xvfb):

| Cenário | Sem a opção | Com a opção | Diferença |
|---|---|---|---|
| 10 abas carregadas (PSS) | 434,3 / 433,4 MB | 430,2 / 430,0 MB | −0,8% |
| 30 abas carregadas (PSS) | 664,2 / 667,9 MB | 658,5 / 662,2 MB | −0,9% |
| Só os processos das 30 abas | 416,6 / 419,8 MB | 417,6 / 419,6 MB | 0 |
| Carga de JavaScript na página | 96 / 109 ms | 154 / 129 ms | +38% |

| Ideia | Resultado | Decisão |
|---|---|---|
| V8 com `--optimize-for-size` só no perfil Economia (item 12 de `PROPOSTAS-RODADA-4.md`) | Menos de 1% de RAM no total, nada nos processos das abas, e o JavaScript das páginas 38% mais lento | Descartado: a regra era ganhar ao menos 3% da RAM com 30 abas sem piorar o carregamento mais de 10% |

O que a opção poupa é código compilado, pouco perto do resto de um processo de aba (Blink, layout, GPU). Os sites pesados que a proposta citava não entram aqui porque o benchmark não sai para a internet; com eles o JavaScript pesa mais, e a lentidão também.

Item 2 (FEAT-121), vídeos e posts incorporados só ao clicar: uma página com 3 `iframe`s de outros sites, vazios, Electron 45, 4 s depois de abrir. Com os quadros carregados, 7 processos e 680 a 689 MB somados; com os quadros parados no portão de pedidos, 4 processos e 441 MB. Cada quadro parado é um processo a menos.

## Medido em 2026-12-14 (propostas para quem joga, item 7)

Live ou vídeo tocando numa aba de fundo, só para ouvir (item 7 de `PROPOSTAS-GAMERS.md`, etapa 1). Build de produção do Glove, sem o Playwright (ele mantém a página "visível" e distorce o teste): o Glove abre a página pela linha de comando e só a interface recebe um clique por CDP. Vídeo 1080p30 H.264 com som, servido localmente por MSE, como a Twitch e o YouTube. 4 núcleos, Xvfb, decodificação no processador (sem placa de vídeo). CPU de todos os processos do Glove, janelas de 10 a 15 s:

| Situação | Quadros decodificados | CPU (% de um núcleo) |
|---|---|---|
| Aba na frente | 30/s | 24 a 28% |
| Aba no fundo (página `hidden`) | 30/s | 17 a 20% |
| Aba no fundo, 45 s depois | 30/s | 18% |
| Aba no fundo com a faixa de vídeo desligada (`videoTracks[0].selected = false`) | 0/s, o som continua | 3% |

O Chromium do Glove **continua decodificando o vídeo** de uma aba escondida que toca som: só o desenho para (−30%). A otimização do Chromium que desliga a faixa de vídeo no fundo não entra, nem com `--enable-features=BackgroundVideoTrackOptimization`. Desligar a faixa leva a aba de 18% para 3% de um núcleo (−83%), bem acima do corte de 10% da proposta. No Windows a janela coberta por um jogo em tela cheia sem bordas também deixa a página `hidden` (oclusão nativa do Chromium), então vale o mesmo; lá a decodificação vai para a placa (FEAT-122), e a parte que sai da CPU é menor.

Alavanca encontrada, com um custo: `videoTracks` só existe com a opção do Blink `AudioVideoTracks`, que o Chrome não liga. Ligada, toda página vê a API, e isso diferencia o Glove do Chrome (impressão digital, RF-PRV de fingerprinting). Etapa 2 depende de decisão: aceitar esse sinal, procurar outro caminho (por exemplo pedir a menor qualidade ao player do site), ou parar aqui. Script: `glove/live-no-fundo/run.mjs` nos arquivos do projeto.

## Limites conhecidos

- Ainda não roda na CI: os números dependem da máquina, e o GitHub Actions do repositório não está iniciando os jobs (2026-11-24). A comparação com `GLOVE_BENCHMARK_BASELINE` já falha com regressão acima de 10% quando for ligada.
- Sem sites reais: anúncios, vídeos e scripts pesados mudariam muito o custo por aba. A página de teste mede o custo do navegador, não o da web.
- Partida "a frio" de verdade exige limpar o cache de disco do sistema operacional; aqui a medida é com o cache quente.
