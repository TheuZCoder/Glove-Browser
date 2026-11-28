# FEAT-082 — Sonda de WebGL sob demanda

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/082-sonda-webgl-sob-demanda` |
| **Requisitos** | RNF-PERF-01, RF-PRV-19 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove (rotina diária de RAM e CPU) · 2026-11-28 |

## 1. Problema

O detector de fingerprinting (FEAT-057) troca o `getParameter` do WebGL em toda página, antes dos scripts dela. Só ler `WebGLRenderingContext.prototype` e `WebGL2RenderingContext.prototype` obriga o Blink a montar as duas interfaces inteiras (centenas de métodos e constantes) no mundo da página. Medido no benchmark: isso custa cerca de 0,75 MB por aba, mesmo nas páginas que nunca usam WebGL, que são quase todas.

## 2. Objetivo e fora de escopo

**Objetivo:** o protótipo do WebGL só é trocado quando a página cria o primeiro contexto WebGL (`getContext` de um `<canvas>` ou de um `OffscreenCanvas`). O detector continua avisando o mesmo script que lê o nome da placa de vídeo.

**Fora de escopo:**
- As outras técnicas (canvas 2D, fontes, áudio): ficam como estão. Medido sem elas, o ganho a mais seria ~0,08 MB por aba.
- Workers: a sonda não roda neles, nem antes.

## 3. Histórias de usuário

- Como **quem abre muitas abas**, quero **que a proteção contra fingerprinting não pese em cada página** para **ter mais memória livre sem perder o aviso**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma página sem WebGL | A sonda é instalada e a página usa só canvas 2D | Os protótipos do WebGL nunca são lidos | unitário |
| CA-02 | Um script de outro site cria um contexto WebGL depois da sonda | Ele lê `UNMASKED_RENDERER_WEBGL` | O detector conta a técnica `webgl`, o resultado volta igual, e o protótipo é trocado uma vez só | unitário · E2E |
| CA-03 | 10 e 30 abas carregadas no benchmark | Antes e depois | A memória cai, e nenhum outro cenário piora além do ruído | benchmark |

## 5. Comportamento e interface

**Fluxo principal**
1. A sonda troca, por `Proxy`, o `getContext` de `HTMLCanvasElement` e de `OffscreenCanvas`.
2. Quando `getContext` devolve um contexto cujo protótipo tem `getParameter` e ainda não foi visto, a sonda troca o `getParameter` daquele protótipo (WebGL 1 e WebGL 2 têm protótipos diferentes, cada um trocado uma vez).
3. O resto segue a FEAT-057: duas técnicas diferentes do mesmo script de outro site, e o domínio é aprendido.

O observador do `watch` agora roda depois do método original e recebe o resultado dele (é o que permite ver o contexto criado). Se o método original lançar erro, nada é contado.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| A sonda falha ao olhar o contexto | Nada; a página segue com o contexto | Nada |

**Acessibilidade:** não se aplica (sem interface nova).

**Textos:** nenhum.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `preload` | `page/fingerprint-probe.ts` | `getContext` vigiado; `getParameter` trocado no primeiro contexto |
| testes | `page/fingerprint-probe.test.ts`, `tests/e2e/fingerprint-detector.spec.ts` | CA-01 e CA-02 |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não. Igual em todas as janelas. |
| Expõe algo novo à página web ou à UI via IPC? | Não. A página vê um `Proxy` no `getContext`, como já via nos outros métodos. Nenhum canal novo. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Benchmark (FEAT-063, sem ferramenta conectada), 3 rodadas alternadas de cada lado, mediana: **10 abas 453,5 → 446,7 MB (−6,8 MB); 30 abas 696,3 → 674,0 MB (−22,3 MB, ~0,75 MB por aba)**. 1 aba (nova guia, sem página) 332,5 → 332,3 MB; 9 suspensas 347,0 → 346,5 MB. Partida (378 → 371 ms), CPU ociosa (0,1%), despertares (11 → 12/s) e carga de JavaScript (101 → 102 ms) ficaram no ruído. CPU: uma chamada a mais de `Proxy` em cada `getContext`, que a página faz poucas vezes. |
| Algum dado pode ir para log? Qual? | Nada. |

**Limite aceito:** um script que guarde `WebGLRenderingContext.prototype.getParameter` antes de criar o primeiro contexto e o chame depois com `.call(gl, ...)` escapa da contagem de `webgl`. Os scripts de fingerprinting conhecidos chamam `gl.getParameter` no contexto criado; as outras técnicas continuam vigiadas desde o início.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | Interfaces falsas que contam a leitura do protótipo | `src/preload/page/fingerprint-probe.test.ts` |
| CA-02 | Script de outro site lê a placa de vídeo e cria áudio (WebGL pelo SwiftShader) | `tests/e2e/fingerprint-detector.spec.ts` |
| CA-03 | `npm run benchmark` antes e depois | `docs/benchmarks/README.md` |

## 9. Tarefas

- [x] Spec
- [x] `preload`: `getContext` vigiado, WebGL trocado sob demanda
- [x] Testes dos critérios de aceite
- [x] Medição registrada no benchmark e no TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Também deixar o canvas 2D sob demanda | Sim · Não | Não: ~0,08 MB por aba e o código da sonda passaria do limite de 80 linhas por função (ela é serializada e não pode ser dividida em módulos) |

## 11. Homologação

- [ ] Detector avisa num site real que tira a digital por WebGL (ex.: um teste de fingerprint)
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação, implementação e medição |
