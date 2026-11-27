# BUG-004 — Anúncios em vídeo do YouTube passam com o bloqueador ligado

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `bugfix/004-anuncios-youtube` |
| **Gravidade** | Alta |
| **Requisito/feature afetado** | RF-ADB-02 (filtros cosméticos e scriptlets) · ADR-0003 |
| **Versão onde ocorre** | develop até `27c3d36` |
| **Autor / data** | Glove · 2026-11-27 |

## 1. Como reproduzir

1. Abra o Glove com o bloqueador ligado (a barra mostra "Protegido").
2. Abra três vídeos do YouTube.

**Ambiente:** Windows, build da develop. No Brave, com perfil limpo, os mesmos vídeos não mostram anúncio.

## 2. Comportamento esperado × observado

- **Esperado:** os vídeos começam sem anúncio, como no Brave ou no uBlock Origin.
- **Observado:** os anúncios em vídeo aparecem; um ficou em loop e outro vídeo travou em 0:00.

## 3. Causa raiz

O YouTube serve anúncios do mesmo domínio do vídeo, então bloquear requisições não basta. Quem os tira são os *scriptlets* das listas do uBlock (`json-prune`, `set`, `trusted-replace-fetch-response` etc.), que editam a resposta do player antes de o player lê-la. As listas já traziam essas regras: para `www.youtube.com` o motor devolve 30 scriptlets.

O problema era **quando** elas rodavam. O preload do Ghostery (`@ghostery/adblocker-electron-preload`) pede os filtros com `ipcRenderer.invoke` e o processo principal responde injetando os scriptlets com `webContents.executeJavaScript`. Isso é assíncrono: os scripts iniciais da página já rodaram quando os scriptlets chegam. No YouTube, a resposta do player com os anúncios (`ytInitialPlayerResponse`) vem num script logo no começo do HTML, então o scriptlet chegava tarde. Aplicado só em parte (pega as próximas requisições, mas não a primeira resposta), ele ainda confunde o player: daí o anúncio em loop e o vídeo parado em 0:00.

Confirmado num experimento com Electron 45, página com CSP estrita e Trusted Types como a do YouTube: pelo caminho do Ghostery, o primeiro script da página não vê o scriptlet; pelo caminho novo, vê.

## 4. Correção

Um script cosmético próprio (`src/preload/blocker`) substitui o do Ghostery:

- No início de cada documento principal (http/https), pede ao processo principal, **de forma síncrona** (`ipcRenderer.sendSync`), o CSS e os scriptlets do site. O principal aplica o CSS (`insertCSS`, como antes) e devolve os scriptlets.
- O preload roda cada scriptlet no mundo da página com `webFrame.executeJavaScript`, que executa na hora, antes de qualquer script da página, e não passa pela CSP nem pelos Trusted Types dela.
- Depois do `DOMContentLoaded`, o monitor de DOM do Ghostery (`@ghostery/adblocker-content`, a mesma lógica do preload antigo) pede CSS para ids e classes novos, com `invoke`; esse canal nunca devolve scriptlets.
- Página sem proteção (sessão não protegida, bloqueio desligado, exceção do usuário ou `$elemhide`) recebe `null` e não liga o monitor de DOM.

Os canais (`src/contracts/cosmetic-filters.ts`) ficam abertos de vez, respondendo `null` com o bloqueio desligado: fechar um canal síncrono com uma página no meio do pedido a deixaria parada. Toda resposta do canal síncrono é enviada, inclusive em erro (que vai para o log). A entrada do monitor de DOM é validada (listas de texto, até 4096 itens).

Arquivos: `src/preload/blocker/index.ts`, `src/contracts/cosmetic-filters.ts`, `src/main/infrastructure/blocker/{cosmetic-filters,ghostery-blocker}.ts`, `electron.vite.config.ts`, `package.json` (`@ghostery/adblocker-content`, já instalado como dependência do Ghostery, agora declarado).

Alternativas descartadas: injetar `<script>` pelo DOM (barrado pela CSP e pelos Trusted Types do YouTube); `contextBridge.executeInMainWorld` (recebe função, não texto, e o texto exigiria `eval` na página).

Fora desta correção: o espelho das listas do uBlock mantido pelo Ghostery atrasa em relação ao uAssets. Se, depois desta correção, algum anúncio do YouTube ainda passar, o próximo passo é avaliar baixar as listas do uBlock direto do uAssets.

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| Scriptlet do site roda antes do primeiro script da página, com CSP estrita e Trusted Types; CSS do site esconde o elemento; outro site não recebe nada | `tests/e2e/scriptlets.spec.ts` | Sim |
| Scriptlets e CSS por site, exceção `$elemhide`, CSS do DOM sem scriptlets, validação da entrada | `src/main/infrastructure/blocker/cosmetic-filters.test.ts` | Novo |

O YouTube não abre no ambiente de testes; a validação com vídeos reais fica na homologação.

## 6. Impacto em privacidade, segurança e recursos

- **Rede e dados:** nada muda; nenhuma requisição nova, nada gravado.
- **Segurança:** os scriptlets já rodavam no mundo da página (antes por `executeJavaScript` do principal); agora rodam pelo preload, no mesmo mundo. Os canais só respondem a páginas de sessões protegidas e validam a entrada. A página não vê os canais (o preload roda no mundo isolado, com sandbox).
- **RAM e CPU:** troca um preload por outro de tamanho parecido, sem processo novo. O pedido síncrono custa menos de 1 ms por documento (medido: 0,5 ms para montar os 30 scriptlets do YouTube, menos de 0,1 ms num site comum). O monitor de DOM deixa de rodar em páginas em exceção.

## 7. Homologação

- [ ] Três vídeos do YouTube abrem sem anúncio no Windows, com o bloqueador ligado
- [ ] Com o site em exceção, os anúncios voltam (a exceção continua valendo)
- [x] Teste de regressão incluído
- **Homologado por / data:**
