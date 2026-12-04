# FEAT-122 — Vídeo pelo decodificador da placa de vídeo

| Campo | Valor |
|---|---|
| **Status** | Em homologação (falta medir no Windows) |
| **Branch** | `feature/122-video-pela-placa` |
| **Requisitos** | RF-RES-22 (novo), RF-RES-01 |
| **Pilar principal** | Leveza |
| **Fase do TODO** | Fase 20 (item 1 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

O YouTube e outros sites perguntam ao navegador quais formatos de vídeo ele toca e escolhem o mais moderno, quase sempre AV1 e depois VP9. Quando a placa de vídeo não decodifica AV1 (a maioria das anteriores a 2020 e 2021), o Chromium decodifica no processador, e a CPU dispara.

## 2. Objetivo e fora de escopo

**Objetivo:** fora do perfil Desempenho, a página ouve "não toca" para as famílias de vídeo (AV1, VP9, H.264) que este computador decodificaria no processador, quando outra família vai para a placa. O site cai para essa outra, com a mesma resolução.

**Fora de escopo:**
- Chave própria nas configurações: o perfil Desempenho já é o "não mexa em nada".
- Áudio: decodificar áudio no processador custa pouco.

## 4. Critérios de aceite

- **CA-01** — Com AV1 no processador e H.264 na placa, `MediaSource.isTypeSupported`, `canPlayType` e `mediaCapabilities.decodingInfo` dizem que AV1 não toca; H.264 continua tocando.
- **CA-02** — Sem nenhuma família na placa (sem aceleração, máquina virtual), nada muda.
- **CA-03** — No perfil Desempenho, nada muda nas abas novas.
- **CA-04** — Vale também nos quadros: o player do YouTube incorporado escolhe o formato dele.

## 5. Medição

Pendente, no Windows do Matheus: o mesmo teste do YouTube de 2026-11-27 (3 vídeos 720p e 1080p), CPU antes e depois. No Xvfb da nuvem não há placa: o Chromium diz que nenhuma família é eficiente, e a regra do CA-02 não muda nada. A estimativa da proposta é de 30% a 70% de um núcleo a menos por vídeo 1080p em AV1.

## 6. Design técnico

- Uma vez por execução, na primeira janela, o principal pergunta ao Chromium da UI `decodingInfo` de um 1080p de cada família; `powerEfficient` diz se vai para a placa (`infrastructure/electron/video-codecs.ts`).
- `domain/media/video-codecs.ts`: `cpuCodecs` escolhe as famílias do processador (nenhuma se nada vai para a placa).
- `web-preferences.ts`: as abas novas recebem `--glove-cpu-codecs=av01` em `additionalArguments`. Mudar o perfil vale para os processos que nascerem depois.
- `preload/page/codec-filter.ts`: lê a linha de comando e, no mundo da página e antes dos scripts dela, embrulha `MediaSource.isTypeSupported`, `ManagedMediaSource.isTypeSupported`, `HTMLMediaElement.canPlayType` e `MediaCapabilities.decodingInfo`.

## 7. Privacidade, segurança e recursos

- **Privacidade:** um site pode notar que o Glove diz não tocar AV1 numa máquina que o Chrome diria que toca. É a mesma resposta de um computador sem AV1, e só acontece onde o AV1 iria para o processador.
- **Memória/CPU:** uma pergunta por execução; nas páginas, quatro funções embrulhadas, sem custo até o site perguntar.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Escolha das famílias e a linha de comando | `domain/media/video-codecs.test.ts` |
| E2E | CA-01 e CA-03 (com as famílias vindas do teste) | `tests/e2e/video-codecs.spec.ts` |
