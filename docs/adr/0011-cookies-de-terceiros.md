# ADR-0011 — Bloquear cookies de terceiros com a opção do serviço de rede do Chromium

**Status:** Aceito (Matheus, 2026-11-17)
**Data:** 2026-11-17
**Decisão relacionada:** D-09
**Requisitos afetados:** RF-PRV-03, RF-PRV-02

## Contexto
A RF-PRV-03 pede que, por padrão, cookies de terceiros não sejam enviados nem gravados. O Electron não expõe a configuração de cookies de terceiros do Chrome. A D-09 recomendava começar pela interceptação em `webRequest` (opção A) e pedia um spike para confirmar se alguma opção do Chromium (opção B) funcionava.

## Spike
Script: `scripts/spikes/third-party-cookies.mjs`. Ambiente: Electron 45.3.3 (Chromium 156), Linux.

Um servidor HTTPS local faz o papel de rastreador (`tracker.test`). Ele grava um cookie quando visitado diretamente. Depois `site.test` o embute como imagem, iframe e `fetch` com credenciais, e o iframe ainda grava um cookie por `document.cookie`. Todos os cookies usam `SameSite=None; Secure`.

| Variante | Cookie enviado em contexto de terceiro | Cookie gravado em contexto de terceiro | Cookie de primeira parte |
|---|---|---|---|
| Sem nada | Sim (imagem, iframe, fetch) | Sim (cabeçalho e `document.cookie`) | Mantido |
| `--test-third-party-cookie-phaseout` | **Não** | **Não** | Mantido |
| `--enable-features=ForceThirdPartyCookieBlocking` | Sim | Sim | Mantido |
| `--enable-features=TrackingProtection3pcd` | Sim | Sim | Mantido |

Só a opção `--test-third-party-cookie-phaseout` teve efeito. Ela age no serviço de rede, então vale para todas as sessões, inclusive as das janelas privadas.

## Opções consideradas
1. **A. Interceptar em `webRequest`**: remover `Cookie` das requisições e `Set-Cookie` das respostas de terceiros.
   - A favor: permite exceções por site e pode ser ligada sem reiniciar.
   - Contra: `webRequest` só vê cabeçalhos. Um iframe de terceiro continuaria lendo e gravando cookies por `document.cookie`. Isto é raciocínio sobre a API, não foi medido no spike.
   - Contra: o Electron aceita um único listener por evento e por sessão, e o bloqueador já ocupa `onBeforeRequest` e `onHeadersReceived`. Seria preciso compor os dois no mesmo listener.
2. **B. Opção do Chromium `--test-third-party-cookie-phaseout`**.
   - A favor: bloqueio completo, medido no spike, com uma linha de código e sem custo por requisição.
   - Contra: é uma opção de teste do Chromium, sem garantia de continuar existindo.
   - Contra: vale para o processo inteiro. Mudar a preferência exige reiniciar o Glove, e não há exceção por site.
3. **C. Não bloquear na 1.0.** Descumpre a RF-PRV-03.

## Decisão
Opção B, ligada por padrão e controlada pela preferência `blockThirdPartyCookies`.

Isto difere da recomendação original da D-09 (opção A), por causa do resultado do spike. O Matheus aceitou a troca em 2026-11-17.

## Consequências
- `hardenApp` aplica a opção antes de `app.whenReady()`. As preferências passam a ser lidas antes disso.
- `tests/e2e/third-party-cookies.spec.ts` repete o experimento a cada execução da CI. Se uma atualização do Electron remover ou mudar a opção, o teste falha e este ADR precisa ser revisto; a opção A fica como plano reserva.
- Sites que dependem de cookies de terceiros (alguns logins embutidos, widgets de comentários) podem quebrar. A saída hoje é desligar `blockThirdPartyCookies` e reiniciar. O interruptor na interface entra com a página de configurações (FEAT-008).
- Em aberto para o FEAT-006 (permissões): verificar se conceder a permissão `storage-access` a um site embutido libera os cookies dele com o bloqueio ligado. Se liberar, essa é a exceção por site.
- O cookie banner e o rastreio por outros meios (armazenamento particionado, fingerprinting) não mudam com esta decisão.
