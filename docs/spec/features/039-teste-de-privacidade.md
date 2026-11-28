# FEAT-039 — Teste automático de privacidade

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/039-teste-de-privacidade` |
| **Requisitos** | RF-PRV-01, RF-PRV-08 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 1 (Privacidade e segurança básicas) |
| **ADRs relacionados** | ADR-0005 |
| **Autor / data** | Glove · 2026-11-24 |

## 1. Problema

O ADR-0005 diz o que o Glove pode contatar sozinho, mas nada conferia isso. Um serviço do Chromium ou uma mudança no código podia mandar dados para fora sem ninguém ver.

## 2. Objetivo e fora de escopo

**Objetivo:** um teste E2E abre o Glove, usa o navegador sem visitar a web (partida, barra de endereço, páginas internas, janela privada e uma página local com dicas de pré-busca) e falha se algum host fora do ADR-0005 for contatado. Isso vale para requisições e resoluções de nome, do Chromium e do Node.

**Fora de escopo:**
- Conferir o que os sites visitados carregam: isso é do bloqueador.
- A janela Tor e o atualizador: só rodam com o tor e no app instalado. Os hosts deles estão na lista permitida.
- Conferir o app instalado (fuses ligados): o teste usa o build de desenvolvimento.

## 3. Histórias de usuário

- Como **pessoa preocupada com privacidade**, quero **que o navegador não fale com ninguém sem eu pedir** para **não ser rastreada pelo próprio navegador**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | um contato com host fora do ADR-0005 e fora do servidor do teste | o teste avalia os logs | o teste falha e mostra o host e o evento | unitário + E2E |
| CA-02 | o Glove aberto num perfil novo, usado sem visitar a web | fecha | nenhum contato fora do ADR-0005, em janela normal ou privada | E2E |
| CA-03 | uma página com `<link rel="dns-prefetch">` | carrega | o nome não é resolvido | E2E |
| CA-04 | uma sessão nova | é criada | o dicionário do corretor não é baixado | E2E |
| CA-05 | o gancho do Node ou o log de rede não funcionou | o teste roda | o teste falha em vez de passar sem medir | E2E |

## 5. Comportamento e interface

Sem interface. Duas correções no app, achadas pelo próprio teste:

| Vazamento | Causa | Correção |
|---|---|---|
| Toda sessão nova baixava `https://redirector.gvt1.com/edgedl/chrome/dict/en-us-10-2.bdic` (Google) | A sessão nasce com o idioma do sistema; desligar o corretor depois não cancela o download | `session.setSpellCheckerLanguages([])` em `hardenSession` |
| `<link rel="dns-prefetch">` da página resolvia o nome | Configuração padrão do Blink; não é requisição, então o bloqueador não vê | `--blink-settings=dnsPrefetchingEnabled=false` em `hardenApp` |

`<link rel="preconnect">` não abre conexão no Electron (medido) e `<link rel="prefetch">` é uma requisição comum, que passa pelo bloqueador.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `infrastructure` | `electron/app-hardening.ts`, `electron/session-hardening.ts` | As duas correções |
| `tests/privacy` | `network-contacts.ts` (+ teste) | Regras puras: ler o log de rede do Chromium e o do Node, achar os hosts e apontar os que estão fora do ADR-0005 |
| `tests/fixtures` | `capture-node-network.cjs` | Gancho carregado com `electron -r`: anota cada `fetch` (canal `undici:request:create`) e cada `dns.lookup` do Node |
| `tests/e2e` | `privacy.spec.ts`, `glove-app.ts` | O cenário. Sem o `MAP * ~NOTFOUND` dos outros testes, para o log mostrar o nome original de cada host, e com `--no-proxy-server` |

Por que o log de rede e não um proxy de captura (como o ADR-0005 sugeria): o proxy só vê o que é enviado a ele, e com proxy o Chromium não resolve nomes localmente. O `--log-net-log` vê todas as sessões, inclusive as internas, e cada resolução de nome.

### 6.4 Dependências novas

Nenhuma.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Tira duas. |
| Grava algo em disco? | Só o teste, numa pasta temporária apagada no fim. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU | Nenhum: uma opção do Blink e uma lista de idiomas vazia. |
| Algum dado pode ir para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | `findViolations`, `contactsFromNetLog`, `contactsFromNodeLog`, `hostOf` | `tests/privacy/network-contacts.test.ts` |
| CA-02..CA-05 | Glove usado sem visitar a web, janela normal e privada | `tests/e2e/privacy.spec.ts` |

Conferido: sem `setSpellCheckerLanguages([])` o E2E falha com `redirector.gvt1.com`; sem a opção do Blink, falha com `dns-prefetch.example`.

## 9. Tarefas

- [x] Spec
- [x] Regras puras com testes
- [x] Gancho do Node e cenário E2E
- [x] Correções dos dois vazamentos
- [x] ADR-0005 e TODO atualizados

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Como capturar | proxy · log de rede do Chromium + gancho do Node | Log de rede + gancho: vê resoluções de nome e sessões internas |

## 11. Homologação

- [ ] Rodar `tests/e2e/privacy.spec.ts` no Windows
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-24 | Criação |
