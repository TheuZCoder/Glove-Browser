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

Números de máquinas diferentes não se comparam. A linha de base daqui serve para comparar execuções no mesmo tipo de ambiente e para ver a proporção entre os cenários.

## Método

- Build de produção (`out/`) no Electron real, perfil novo a cada cenário, listas de filtros embutidas.
- Páginas servidas localmente: um artigo simples (60 parágrafos, 100 links, um script pequeno). Cada aba abre num site diferente (`site0.test`, `site1.test`...), então cada uma ganha seu processo, como na navegação real. Nada sai para a internet.
- **Memória:** soma de todos os processos do Glove (`app.getAppMetrics()`). No Linux é a **PSS** lida de `/proc/<pid>/smaps_rollup`, que divide as páginas compartilhadas entre os processos. No Windows é a memória privada. Somar o conjunto de trabalho (RSS) contaria as bibliotecas compartilhadas uma vez por processo, e quase dobraria o total.
- Espera 5 s depois de carregar e usa a mediana de 3 leituras, com 1 s entre elas.
- **Partida:** do pedido de abrir o processo até a barra de endereço aceitar texto, mediana de 5 aberturas.
- **CPU ociosa:** segundos de CPU gastos por todos os processos em 10 s sem interação, com 10 abas carregadas, em % de um núcleo. **Despertares:** quantas vezes por segundo os processos acordam a CPU; é o que pesa na bateria.
- **Suspensas:** usa a opção de teste que suspende abas em segundo plano depois de 1 s. Ficam 9 suspensas e a da frente carregada.

## Linha de base: 2026-11-24

[`linha-de-base-linux-x64.json`](linha-de-base-linux-x64.json). Contêiner Linux x64 de nuvem, 4 núcleos, Electron 45.4.1, tela virtual (`xvfb`, GPU por software), commit da `develop` depois do PR #42. Três execuções seguidas variaram menos de 1% na memória.

| Cenário | Resultado | Processos | Meta 1.0 (`00-visao.md`) |
|---|---:|---:|---|
| Partida até a barra de endereço utilizável | 383 ms | — | ≤ 1,5 s ✅ |
| Memória com 1 aba (nova guia) | 339 MB | 4 | ≤ 250 MB ❌ |
| Memória com 10 abas carregadas | 466 MB | 14 | — |
| CPU ociosa com 10 abas (média de 10 s) | 0,1% | 14 | — |
| Despertares de CPU com 10 abas ociosas | 3 /s | 14 | — |
| Memória com 10 abas, 9 suspensas | 353 MB | 5 | ≤ 40% de 10 abas sem suspensão ❌ (76%) |
| Memória com 30 abas carregadas | 726 MB | 34 | — |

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

## Limites conhecidos

- Ainda não roda na CI: os números dependem da máquina, e o GitHub Actions do repositório não está iniciando os jobs (2026-11-24). A comparação com `GLOVE_BENCHMARK_BASELINE` já falha com regressão acima de 10% quando for ligada.
- Sem sites reais: anúncios, vídeos e scripts pesados mudariam muito o custo por aba. A página de teste mede o custo do navegador, não o da web.
- Partida "a frio" de verdade exige limpar o cache de disco do sistema operacional; aqui a medida é com o cache quente.
