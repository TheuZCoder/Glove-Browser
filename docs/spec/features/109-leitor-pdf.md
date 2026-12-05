# FEAT-109 — Leitor de PDF (spike)

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/109-leitor-pdf` |
| **Requisitos** | RF-NAV-24 (novo) |
| **Pilar principal** | Navegação |
| **Fase do TODO** | Fase 19 (item 10 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-29 |

## 1. Pergunta

O leitor de PDF do Chromium abre nas abas do Glove (Electron 45.5)? Quanto custa?

## 2. Resultado

**Abre, e já abria antes desta mudança.** Um link para um PDF mostra o leitor do Chromium na própria aba (miniaturas, zoom, girar, baixar, imprimir), sem passar pelo gerenciador de downloads. O título da aba é o nome do arquivo e a barra mostra o endereço do PDF, com o cadeado normal.

O leitor é uma extensão interna (`chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai`) num quadro dentro da página, com sandbox. Ela não precisa de `webPreferences.plugins`. Num Electron puro, com e sem `plugins: true`, o resultado foi o mesmo.

**Custo medido** (nuvem, Linux, Xvfb, memória de trabalho de cada processo):

| | Processos de página | Memória somada |
|---|---|---|
| Aba com página HTML | 1 | ~95 MB |
| A mesma aba com o PDF de uma página | 3 | ~95 + 136 + 135 MB |

O PDF abre dois processos a mais: o da extensão do leitor e o do quadro do PDF. Eles fecham quando a aba sai do PDF, e o E2E confere isso. A memória de trabalho conta páginas compartilhadas, então a conta exata fica para a homologação no Windows (memória privada no Gerenciador de Tarefas).

## 3. Decisão

- Nenhuma mudança de código: o leitor fica como está, porque abrir sem baixar é o que o usuário espera.
- Um E2E guarda o comportamento: se uma atualização do Electron fizer o PDF virar download, o teste avisa.
- O leitor é atualizado junto com o Electron, como o resto do Chromium.
- **Não muda:** PDF aberto conta como aba ocupada para a suspensão (FEAT-007) e o congelamento (FEAT-095), como qualquer página.

## 4. Critérios de aceite

- **CA-01** — Um link para um PDF abre o leitor na aba, sem download.
- **CA-02** — Ao sair do PDF, os processos do leitor fecham.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| E2E | CA-01, CA-02 | `tests/e2e/pdf-viewer.spec.ts` |

## 11. Homologação

- [ ] No Windows, abrir um PDF da web e um arquivo local arrastado para a janela
- [ ] Medir a memória privada dos processos do leitor no Gerenciador de Tarefas com um PDF grande
- [ ] O botão de baixar do leitor salva pelo gerenciador de downloads do Glove
- **Homologado por / data:**
