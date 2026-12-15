# FEAT-163 — Chamadas e jogos na nuvem por UDP, por site

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/163-udp-por-site` |
| **Requisitos** | RF-PRV-04 (alterado) |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 22 (para quem joga) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-15 |

## 1. Problema

Para não vazar IP (RF-PRV-04), toda aba usa a política de WebRTC `disable_non_proxied_udp`. Sem um proxy com UDP, ela força voz, vídeo e jogo na nuvem a usar só TCP: mais atraso e travadas quando um pacote se perde. Item 5 de [PROPOSTAS-GAMERS.md](../../PROPOSTAS-GAMERS.md). Por ser uma troca de privacidade, o Matheus escolheu em 2026-12-15 a opção da lista por site, em vez de liberar para todos.

## 2. Objetivo e fora de escopo

**Objetivo:** o usuário liga "Chamadas e jogos na nuvem" no escudo da barra, num site. Nesse site, numa janela normal sem proxy, a aba passa a usar `default_public_interface_only`: o WebRTC usa UDP só pela interface pública. O IP local continua escondido; o site vê o IP público, como já vê em qualquer pedido sem proxy. A lista aparece em Configurações › Rede, onde dá para tirar um site.

**Fora de escopo:**
- Janela privada e Tor: não oferecem o interruptor e sempre ficam só por proxy (a lista vai para o disco, e o Tor não deve expor IP).
- Janela normal com proxy (FEAT-033): continua só por proxy em todo site, para o tráfego não sair por fora dele.
- Liberar UDP para todos os sites: recusado pela troca de privacidade.

## 3. Histórias de usuário

- Como **quem joga na nuvem ou faz chamadas no navegador**, quero **ligar UDP só nos sites que uso para isso**, sem deixar todos os outros verem meu IP pelo WebRTC.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Site fora da lista | A página abre | Política `disable_non_proxied_udp` | unitário · E2E |
| CA-02 | Janela normal sem proxy | Liga o interruptor no escudo | A aba aberta passa a `default_public_interface_only` na hora (vale para as próximas conexões) | E2E |
| CA-03 | Um site na lista | Outro site abre | Continua só por proxy | unitário · E2E |
| CA-04 | Site na lista | Tira o site nas configurações | A aba volta ao padrão | E2E |
| CA-05 | Site na lista | Abre o site na janela privada | Sem interruptor no escudo; política estrita | E2E |
| CA-06 | Site na lista, proxy ligado na janela normal | A página abre | Política estrita | unitário |

## 5. Comportamento e interface

- **Escudo da barra:** nova linha "Chamadas e jogos na nuvem" com o detalhe "Voz e jogo com menos atraso; o site vê o seu IP público." Só na janela normal, com uma página aberta.
- **Configurações › Rede:** seção "Chamadas e jogos na nuvem" com a explicação da troca, como pôr um site e a lista com "Tirar".
- **Política:** a cada navegação do quadro principal (no início e de novo quando a página chega, para pegar uma mudança da lista no meio do caminho), o processo principal escolhe a política pela regra `webRtcPolicyFor` (site na lista, janela normal, sem proxy). Ao mudar a lista, as abas abertas recebem a nova política; ao ligar um proxy, as abas da janela voltam ao estrito.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `webrtc/udp-sites.ts` (novo), `preferences.ts` (v30, `udpSites`) | Regra da política; lista nas preferências |
| `composition` | `udp-sites.ts` (novo), `vault.ts`, `browsing-sessions.ts`, `browser-snapshot.ts` | Aplicar a política nas navegações e ao mudar lista ou proxy; IPC |
| `infrastructure` | `electron/tab-surface.ts` | Aba nasce estrita (`STRICT_WEBRTC_POLICY`) |
| `contracts`/`preload` | `channels`, `schemas`, `glove-api`, `settings` | `blocker:toggle-udp`, `settings:remove-udp-site` |
| `ui` | `ProtectionPanel.tsx`, `UdpSitesSection.tsx`, `settings-catalog`, i18n `udp-sites.ts` | Interruptor e lista |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | A lista de sites, nas preferências. A privada e o Tor não mudam a lista nem a aplicam. |
| Expõe algo novo à página web ou à UI via IPC? | À página, só o IP público pelo WebRTC nos sites ligados (o IP local segue escondido). À UI, dois canais validados (o de ligar só aceita a janela normal). |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Um ouvinte de `did-start-navigation` por aba e uma comparação de lista por navegação: desprezível. Nada residente ou periódico. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-03, CA-06 | regra da política | `src/main/domain/webrtc/udp-sites.test.ts` |
| CA-01..04 | escudo e configurações mudam a política da aba | `tests/e2e/udp-sites.spec.ts` |
| CA-05 | privada sem interruptor e estrita | `tests/e2e/udp-sites.spec.ts` |
| RF-PRV-04 | página comum não revela IP pelo WebRTC | `tests/e2e/fingerprinting.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: regra e preferência v30
- [x] `composition`: aplicar nas navegações, ao mudar a lista e ao ligar proxy
- [x] `ui`: interruptor no escudo e seção nas configurações
- [x] Testes dos critérios de aceite
- [x] Requisito RF-PRV-04 e TODO
- [ ] Homologar no Windows: chamada no Discord/Meet e jogo no xCloud com o site ligado (conferir pelo atraso e, no Monitor de Recursos, conexões UDP do Glove)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Liberar UDP para todos fora de proxy ou só por site? | Todos · lista por site · não mudar | Lista por site (Matheus, 2026-12-15). |
| 2 | Onde fica o interruptor? | Escudo · cadeado · só configurações | Escudo, junto do controle virtual e do JavaScript por site. |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-15 | Criação e implementação |
