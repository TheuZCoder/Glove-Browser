# BUG-009 — Abas que não cabem na faixa somem, inclusive a recém-aberta

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `bugfix/009-abas-que-nao-cabem` |
| **Gravidade** | Média |
| **Requisito/feature afetado** | RF-NAV-02 · FEAT-015 |
| **Versão onde ocorre** | 0.2.0 / `develop` em 2026-12-15 |
| **Autor / data** | Glove (rotina diária de interface) · 2026-12-15 |

## Por que vale a pena

Candidatos avaliados nesta execução (filtro do Matheus: uso real, ajuda de fato, viável, não trivial):

1. **Abas que não cabem somem (este).** Uso real: 12 ou mais abas numa tela de 1280 px já passam da largura (cada aba encolhe até 96 px). Ajuda de fato: a aba nova recém-aberta aparece e toda aba volta a ser alcançável com o mouse; verificar abrindo 20 abas. Viável: CSS e um gancho pequeno, sem nada residente. Não trivial: hoje metade das abas fica inalcançável pelo mouse. **Venceu** por ser um defeito que qualquer pessoa com muitas abas encontra.
2. **F3 / Ctrl+G para o próximo resultado da busca na página, com a barra lembrando o termo.** Útil, mas a busca já funciona com Enter e com as setas; ganho menor. Fica para uma próxima.
3. **Aba mais larga quando a faixa rola (título legível em vez de "N.").** Depende deste; mudar a largura mínima muda o visual de todo mundo e merece medir antes. Fica para uma próxima.

## 1. Como reproduzir

1. Janela de 1280 px de largura (ou menor).
2. Abrir 20 abas (Ctrl+T ou o botão "+").

**Ambiente:** qualquer sistema; conferido no Electron 45 da `develop` com `xvfb`.

## 2. Comportamento esperado × observado

- **Esperado:** a aba ativa aparece inteira na faixa, e toda aba pode ser alcançada com o mouse.
- **Observado:** só cabem umas 10 abas. As outras ficam cortadas, fora da faixa, sem barra de rolagem nem roda do mouse. A aba recém-aberta (a ativa) não aparece: com 21 abas, ela fica em x = 2148 px numa faixa que termina em 1157 px. Só o teclado (setas no `tablist`) ou Ctrl+1..9 alcançavam as escondidas.

## 3. Causa raiz

`.tabs` tinha `overflow: hidden` e cada aba `min-width: 96px`. Abaixo disso as abas não encolhem mais e o excedente era simplesmente cortado; nenhum código trazia a aba ativa à vista.

## 4. Correção

- `styles/tabs.css`: `.tabs` passa a `overflow-x: auto` com `scrollbar-width: none` (sem barra visível; a altura da faixa não muda).
- `features/tabs/use-tab-scroll.ts` (novo): quando a aba ativa muda ou muda de lugar, `scrollIntoView({ inline: 'nearest' })` sem animação traz a aba à vista (não mexe se já está visível); a roda vertical do mouse sobre a faixa rola para o lado, como no Edge e no Firefox.
- `TabStrip.tsx` liga o gancho ao `tablist`.

Arrastar para reordenar continua igual: o Chromium rola a faixa sozinho quando a aba arrastada chega à borda. A dica da aba (FEAT-118) usa `getBoundingClientRect`, que já conta a rolagem.

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| CA-01: aba nova com a faixa cheia aparece inteira | `tests/e2e/tab-overflow.spec.ts` | Sim |
| CA-02: roda do mouse leva às abas do começo, e o clique ativa | `tests/e2e/tab-overflow.spec.ts` | Sim |
| CA-03: Ctrl+1 e Ctrl+9 trazem a aba à vista | `tests/e2e/tab-overflow.spec.ts` | Sim |

Captura antes/depois: `glove/abas-que-nao-cabem/faixa-antes-depois.png` nos arquivos do projeto.

## 6. Impacto em privacidade, segurança e recursos

Sem rede, dados gravados nem IPC novos. Memória/CPU: nada residente nem periódico; um `scrollIntoView` por troca de aba ativa (no-op quando a aba já está à vista) e uma soma no `scrollLeft` por evento de roda sobre a faixa. Sem animação de rolagem. Não muda o consumo, por isso não foi rodado o benchmark.

## 7. Homologação

- [ ] No Windows, abrir 20+ abas: a recém-aberta aparece inteira; a roda do mouse sobre as abas leva às do começo; Ctrl+1/Ctrl+9 trazem a aba à vista; arrastar uma aba até a borda rola a faixa.
- [x] Teste de regressão incluído na CI
- **Homologado por / data:**
