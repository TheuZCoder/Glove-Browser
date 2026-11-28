# FEAT-057 — Detector de fingerprinting que aprende

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/057-detector-de-fingerprinting` |
| **Requisitos** | RF-PRV-19 (novo), RF-PRV-01, RF-PRV-12 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 8 (ideia 7 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | ADR-0005 (sem telemetria) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

As listas de filtros só pegam o rastreador que alguém já catalogou. Um script novo que tira a digital do aparelho (canvas, placa de vídeo, áudio, fontes) passa até entrar numa lista, e isso pode levar meses.

## 2. Objetivo e fora de escopo

**Objetivo:**
- Observar, na própria página, as técnicas típicas de fingerprinting e de qual script elas vieram.
- Um script de **outro site** que usa **duas técnicas diferentes** na mesma página é avisado no painel de proteção e o domínio dele passa a ser bloqueado como terceiro (`||dominio^$third-party`) a partir da próxima página.
- A lista aprendida fica nas configurações, com "Desfazer" por domínio.

**Fora de escopo:**
- Falsificar os valores lidos (ruído no canvas etc.): muda o que a página vê e quebra sites; a resistência básica do D-11 continua como está.
- Compartilhar a lista entre usuários: seria telemetria.
- Olhar dentro de iframes e workers: só o documento principal.

## 3. Histórias de usuário

- Como **quem não quer ser reconhecido entre sites**, quero **que o Glove pegue sozinho o script que mede o meu aparelho** para **não depender de alguém ter catalogado ele**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Script de outro site que lê um canvas com texto e cria um `OfflineAudioContext` | A página roda | O painel de proteção diz "Fingerprinting: fp.test mediu o seu aparelho" | unitário · E2E |
| CA-02 | O domínio foi aprendido | Outra página tenta carregar o mesmo script | O pedido é bloqueado | E2E |
| CA-03 | Script do próprio site, ou uma só técnica, ou domínio de captcha e pagamento (Google, Cloudflare, hCaptcha, Stripe, PayPal, Mercado Pago...) | A página roda | Nada é aprendido | unitário |
| CA-04 | Domínio aprendido | O usuário clica em "Desfazer" nas configurações | Ele sai da lista e volta a carregar | unitário · E2E |
| CA-05 | Janela privada ou Tor | Um script tira a digital | O painel avisa, mas nada é gravado | unitário |
| CA-06 | Proteção desligada no site ou no Glove | Um script tira a digital | Nada é avisado nem aprendido | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. O preload das páginas (`out/preload/page.js`, o mesmo do escudo de formulário) roda no documento principal das páginas http(s) e injeta uma sonda no mundo da página com `contextBridge.executeInMainWorld`, antes dos scripts dela.
2. A sonda troca, por `Proxy`, os métodos observados e segue com a chamada original sem mudar o resultado:
   - `canvas`: `getImageData`, `toDataURL` ou `toBlob` de um canvas onde se desenhou texto;
   - `webgl`: `getParameter` com `UNMASKED_VENDOR_WEBGL` ou `UNMASKED_RENDERER_WEBGL`, trocado só quando a página cria o primeiro contexto WebGL ([FEAT-082](082-sonda-webgl-sob-demanda.md));
   - `audio`: criar um `OfflineAudioContext`;
   - `fonts`: `measureText` com 20 fontes diferentes no mesmo contexto.
3. Para cada técnica, a sonda lê o endereço do script no topo da pilha e avisa o processo principal uma vez por técnica e script.
4. O `FingerprintDetector` junta as técnicas por site do script na página. Na segunda técnica diferente, se a proteção vale para a página, a aba ganha o aviso e, numa janela normal, o domínio entra em `learnedFingerprinters` nas preferências.
5. As regras aprendidas entram no motor do Ghostery junto das regras próprias do usuário, sem recompilar as listas.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| A sonda falha numa chamada | Nada; a página segue | Nada |
| Mensagem inválida do preload | Nada | Nada |

**Acessibilidade:** o aviso é um `role="status"` no painel; a lista das configurações tem nome e botões "Deixar de bloquear ...".

**Textos:** `pt-BR/insights.ts` (`fingerprinting`).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `fingerprinting.ts`, `browser-state.ts` (`fingerprinters`), `settings.ts`, canal `settings:forget-fingerprinter` | Técnicas, aviso e lista |
| `domain` | `fingerprinting/fingerprint-judge.ts`, `preferences.ts` (v16) | Quando aprender, exceções e a regra |
| `application` | `fingerprint-detector.ts`, `tab-manager.ts`, `tab-record.ts`, `tab-events.ts` | Técnicas por página e aviso na aba |
| `infrastructure` | `electron/fingerprint-signals.ts`, `electron/form-shield.ts`, `blocker/ghostery-blocker.ts` | Mensagens do preload e regras aprendidas |
| `composition` | `fingerprinting.ts`, `page-guards.ts`, `site-zoom-store.ts`, `index.ts` | Só janelas normais aprendem |
| `preload` | `page/index.ts`, `page/fingerprint.ts`, `page/fingerprint-probe.ts`, `page/form-shield.ts` | Sonda e escudo no mesmo preload |
| `ui` | `ProtectionPanel.tsx`, `PreferenceSections.tsx`, `BrowserChrome.tsx` | Aviso e lista |

| Canal | Entrada | Saída |
|---|---|---|
| `glove-fingerprint:signal` (página → principal) | `{ scriptUrl, technique }` | nenhuma |
| `settings:forget-fingerprinter` | site | nenhuma |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Só os domínios aprendidos, nas preferências. Janelas privadas e Tor avisam e não gravam. |
| Expõe algo novo à página web ou à UI via IPC? | A página ganha um `Proxy` nos métodos observados, que o V8 mostra como código nativo, e uma função que só manda o sinal. Nada volta para a página. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Um teste de `Set` por chamada observada; a pilha só é lida quando a técnica aparece, uma vez por script. As métricas do E2E de memória seguem iguais. |
| Algum dado pode ir para log? Qual? | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-03 | Exceções e duas técnicas | `src/main/domain/fingerprinting/fingerprint-judge.test.ts` |
| CA-01, CA-03, CA-05, CA-06 | Detector | `src/main/application/fingerprint-detector.test.ts` |
| Mensagens | Validação | `src/main/infrastructure/electron/fingerprint-signals.test.ts` |
| CA-01, CA-02, CA-04 | Script de outro site com canvas e áudio | `tests/e2e/fingerprint-detector.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `infrastructure`, `preload`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-PRV-19 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Quantas técnicas para aprender | 1 · 2 · 3 | 2: uma só aparece em sites legítimos (gráficos, jogos, editores) |
| 2 | Bloquear como | Domínio inteiro · Só como terceiro | Só como terceiro: o próprio site continua abrindo |
| 3 | Captchas e pagamentos | Aprender · Nunca aprender | Nunca: eles usam fingerprinting contra fraude, e bloquear quebra login e compra |

## 11. Homologação

- [ ] Verificado em build de produção depois de uma semana de uso real
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
| 2026-11-28 | FEAT-082: o WebGL é vigiado sob demanda (~0,75 MB a menos por aba) |
