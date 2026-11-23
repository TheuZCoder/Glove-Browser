# FEAT-034 — Resistência básica a fingerprinting

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/034-fingerprinting-basico` |
| **Requisitos** | RF-PRV-11 (nível A), RF-PRV-04, RF-PRV-05 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 5 |
| **ADRs relacionados** | ADR-0006 (revisão de 2026-11-23), D-11 = A |
| **Autor / data** | Glove · 2026-11-23 |

## 1. Problema

Sem pedir permissão, um site junta traços do navegador (fontes instaladas, idiomas, User-Agent, IPs do WebRTC) e reconhece a mesma pessoa entre sites e sessões, mesmo sem cookies.

## 2. Objetivo e fora de escopo

**Objetivo (D-11 = A, básico):** fechar os traços que dá para fechar sem injetar script nas páginas, que custaria CPU em toda página e quebraria sites. E garantir com teste que os já fechados continuam fechados.

| Traço | Antes | Agora |
|---|---|---|
| Lista de fontes instaladas (`queryLocalFonts`) | API presente, negada pela permissão | API desligada (`--disable-blink-features=FontAccess`): a página nem consegue pedir |
| Idiomas | Só o idioma principal, igual no `navigator.languages` e no `Accept-Language` | Igual, agora com teste (ver decisão 1) |
| User-Agent | Sem Electron nem Glove, versão `MAJOR.0.0.0` (RF-PRV-05) | Igual, agora com teste E2E nas duas janelas |
| IPs locais pelo WebRTC | `disable_non_proxied_udp` em toda aba (RF-PRV-04) | Igual, agora com teste E2E: nenhum IP aparece nos candidatos |

**Fora de escopo (nível B ou C da D-11):**
- Ruído em canvas, WebGL e áudio: exige script no mundo principal de cada página.
- Uniformizar fontes medidas por CSS, resolução de tela, fuso horário, `hardwareConcurrency`, `deviceMemory`: o Electron não expõe nada para isso sem script ou mudança no Chromium.
- Client Hints (`navigator.userAgentData`): desligar faria o Glove diferente do Chrome, o que é pior.
- API de bateria: o Chromium do Electron 45 não tem chave para desligá-la.

## 3. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma página qualquer | ela procura `queryLocalFonts` | a API não existe | E2E |
| CA-02 | o Glove em pt-BR | a página lê `navigator.languages` e o servidor lê `Accept-Language` | os dois dizem só `pt-BR` | E2E |
| CA-03 | uma página qualquer | ela lê `navigator.userAgent` | não aparece Electron nem Glove | E2E |
| CA-04 | uma página com `RTCPeerConnection` | ela junta os candidatos ICE | nenhum endereço IP aparece | E2E |
| CA-05 | uma janela privada | os CA-01 a CA-04 rodam nela | dá o mesmo resultado | E2E |

## 4. Design técnico

| Camada | Arquivo | O que muda |
|---|---|---|
| `infrastructure` | `electron/app-hardening.ts` | `--disable-blink-features=FontAccess` antes do `ready` |
| testes | `tests/e2e/fingerprinting.spec.ts` | Página que mostra no título o que conseguiu saber |

## 5. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? | Não. |
| Expõe algo novo à página web ou à UI via IPC? | Não. Tira uma API das páginas. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU | Nenhum, ou um pouco menor: nenhum script novo. |
| Algum dado pode ir para log? | Não. |

## 6. Decisões

| # | Pergunta | Decisão |
|---|---|---|
| 1 | Mandar o `Accept-Language` no formato do Chrome (`pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7`)? | Não. Testado com `session.setUserAgent(ua, idiomas)`: o cabeçalho muda, mas o `navigator.languages` continua só `pt-BR`, e o Electron não deixa mudá-lo sem script. Um cabeçalho que não bate com o JS é um traço mais forte do que um valor curto. Fica como está, igual nos dois lados. |
| 2 | Desligar a API de fontes ou só negar a permissão? | Desligar: sem a API, nenhum site pode pedir a lista, e não há diálogo para explicar esse pedido. |

## 7. Homologação

- [ ] CA-01 a CA-05 num build de produção (Windows e Linux)
- [ ] Conferir num site de teste de fingerprinting (ex.: o do EFF) que a lista de fontes por API não aparece
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-23 | Criação, depois da D-11 = A |
