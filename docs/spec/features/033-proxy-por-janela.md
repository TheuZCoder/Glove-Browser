# FEAT-033 — Proxy por janela

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/033-proxy-por-janela` |
| **Requisitos** | RF-PRV-10 (etapa 1), RF-PRV-04 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 5 |
| **ADRs relacionados** | ADR-0006 (proteção de IP em etapas), D-19 = A |
| **Autor / data** | Glove · 2026-11-23 |

## 1. Problema

Todo site visto pelo Glove recebe o IP do usuário. Quem tem um proxy SOCKS5 ou HTTP (de uma VPN, de um servidor próprio ou do `tor` rodando no computador) não tinha como fazer o Glove usá-lo sem mudar o proxy do sistema inteiro.

## 2. Objetivo e fora de escopo

**Objetivo:** em Configurações → Proteção de IP, o usuário informa um proxy (SOCKS5 ou HTTP, endereço e porta) e escolhe onde usá-lo: nas janelas normais, nas janelas privadas, ou nas duas. A regra vale por sessão de navegação: as janelas normais compartilham uma sessão, e cada janela privada tem a sua.

Com o proxy ligado numa janela:
- todo pedido das páginas dela sai pelo proxy, inclusive para `localhost` e IPs da rede local;
- os nomes dos sites são resolvidos pelo proxy, não pelo DNS do computador;
- se o proxy cair, as páginas falham com "O proxy não respondeu". O Glove nunca volta a sair direto;
- a barra de ferramentas mostra um ícone de proxy;
- o WebRTC não manda UDP fora do proxy (política `disable_non_proxied_udp`, já aplicada a toda aba pelo RF-PRV-04).

Ao mudar a configuração, as conexões abertas daquela sessão são fechadas, e os pedidos seguintes já usam a regra nova. As páginas abertas continuam como estão até recarregar.

Com o proxy desligado, a sessão fica como antes desta feature: segue o proxy do sistema, ou o da linha de comando (`--proxy-server`, `--no-proxy-server`).

**Fora de escopo:**
- Usuário e senha do proxy. O Chromium não aceita autenticação em SOCKS5, e guardar senha pede o cofre do sistema. Fica para depois, se houver pedido.
- Janela Tor com o binário `tor` empacotado (etapa 2 do ADR-0006, outra feature).
- Os pedidos do próprio Glove (listas de filtros, listas personalizadas, atualização do app) continuam saindo direto. Eles não levam dados de navegação, e o ADR-0005 lista cada um.
- Proxy diferente para cada janela normal: elas compartilham cookies e cache, então um proxy por janela não esconderia nada.

## 3. Histórias de usuário

- Como **usuário que tem um proxy**, quero **que as janelas privadas saiam por ele** para **que os sites não vejam meu IP**.
- Como **usuário com o `tor` rodando no computador**, quero **apontar o Glove para `127.0.0.1:9050`** para **esconder meu IP sem trocar de navegador**, sabendo que isso não me dá o anonimato do Tor Browser.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | um proxy SOCKS5 marcado para janelas normais | o usuário abre um site pelo nome | o pedido chega pelo proxy com o nome do site, sem resolução de DNS local | E2E |
| CA-02 | um proxy HTTP marcado para janelas normais | o usuário abre um site | o pedido chega pelo proxy | E2E |
| CA-03 | o proxy marcado só para janelas privadas | o usuário abre um site numa janela normal e numa privada | só a privada passa pelo proxy, e só ela mostra o ícone de proxy | E2E |
| CA-04 | o proxy configurado | ele para de responder | a página mostra "O proxy não respondeu" e nada sai direto | unitário e E2E |
| CA-05 | endereço com espaço, esquema, barra ou `@`, ou porta fora de 1–65535 | o usuário salva | recusa com erro e nada é gravado | unitário e E2E |
| CA-06 | o proxy salvo | o Glove reabre | o proxy volta a valer antes da primeira página | unitário (preferências) e E2E |
| CA-07 | o usuário remove o proxy | abre um site de novo | a sessão volta ao proxy de antes (sistema ou linha de comando), e o ícone some | unitário e E2E |
| CA-08 | preferências da versão 11 | o Glove abre | migram para a 12 sem proxy | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Configurações → Proteção de IP → escolher SOCKS5 ou HTTP, digitar endereço e porta.
2. Marcar "Usar nas janelas normais" e/ou "Usar nas janelas privadas" (as duas vêm marcadas).
3. "Salvar proxy". A mensagem "Proxy salvo" confirma. "Remover proxy" desliga tudo.

O texto da seção diz o que o proxy protege e o que não protege, e indica o Tor Browser para anonimato forte (ADR-0006 e modelo de ameaças).

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Endereço ou porta inválidos | "Endereço do proxy inválido." ou "A porta vai de 1 a 65535." ao lado do botão | nada |
| Proxy fora do ar ou recusando | página de erro "O proxy não respondeu" | nada (o endereço do site não vai para o log) |
| Falha ao aplicar o proxy na sessão (não esperado) | aviso de erro, e a página não abre em vez de sair direto | "Glove: falha ao aplicar o proxy." sem o endereço |

**Acessibilidade:** campos com rótulo visível; os tipos são botões de opção; o ícone da barra tem nome acessível "Esta janela usa o proxy".

**Textos:** `settings.proxy.*`, `toolbar.proxied`, `pageError.kinds.proxy`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `proxy.ts`, `settings.ts`, `browser-state.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | Tipos, canal `settings:set-proxy`, `settings.proxy`, `BrowserState.proxied`, erro `proxy` |
| `domain` | `proxy.ts`, `preferences.ts` (v12), `load-errors.ts` | Validar e normalizar o servidor, montar as regras do Chromium, decidir por escopo |
| `application` | `settings-commands.ts` (`setProxy`) | Validar, gravar e reaplicar nas sessões abertas |
| `infrastructure` | `electron/session-proxy.ts` | `session.setProxy` com `<-loopback>` e `closeAllConnections` |
| `main` | `index.ts` | Sessões abertas e a promessa de proxy pronto, que segura a navegação |
| `ui` | `settings/ProxySection.tsx`, `toolbar/Toolbar.tsx` | Formulário e ícone |

A navegação de cada aba já espera `beforeNavigate` (listas do bloqueador prontas). Agora ela espera também o proxy da sessão estar aplicado. Assim, a primeira página de uma janela nova nunca sai antes do proxy.

### 6.2 Contratos IPC

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `settings:set-proxy` | `{ server: { kind: 'socks5' \| 'http', host ≤ 253, port 1–65535 } \| null, normalWindows, privateWindows }` | `Result<void>` | `INVALID_INPUT` (endereço), `STORAGE` |

### 6.3 Dados persistidos

`preferences.json` passa à versão 12 com `proxy`. Um valor estragado volta ao padrão (sem proxy). As janelas privadas não gravam nada: só leem a preferência.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Só muda por onde saem os pedidos das páginas. |
| Grava algo em disco? Como se comporta no modo privado? | O proxy fica em `preferences.json`, sem senha. O modo privado só lê. |
| Expõe algo novo à página web ou à UI via IPC? | Um canal para a UI, com remetente conferido pelo roteador e entrada validada por esquema e pelo domínio. Nada para as páginas. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU | Nenhum processo ou timer novo. O proxy é resolvido pelo serviço de rede do Chromium que já existe. |
| Algum dado pode ir para log? | Só "falha ao aplicar o proxy", sem endereço do proxy nem do site. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02, CA-03, CA-04, CA-05 | proxies SOCKS5 e HTTP locais que anotam o nome pedido; todo nome sem proxy falha no DNS de teste | `tests/e2e/proxy.spec.ts` |
| CA-04 | `ERR_PROXY_*` e `ERR_SOCKS_CONNECTION_FAILED` viram `proxy` | `src/main/domain/load-errors.test.ts` |
| CA-05, CA-07 | validação, regras e escopo | `src/main/domain/proxy.test.ts` |
| CA-06, CA-08 | migração e valor estragado | `src/main/domain/preferences.test.ts` |
| CA-05 | caso de uso recusa e não grava | `src/main/application/settings-commands.test.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: proxy, preferências v12, erro `proxy`
- [x] `application` e `infrastructure`: `setProxy`, `session-proxy`
- [x] `ui`: seção de configurações e ícone na barra
- [x] Testes dos critérios de aceite
- [x] ADR-0006 aceito para a etapa 1, D-19 e D-11 registradas, TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Por janela ou por tipo de janela? | um proxy por janela normal; por sessão | Por sessão: janelas normais compartilham cookies, então separar o proxy entre elas não esconde nada |
| 2 | Proxy fora do ar | cair para conexão direta; falhar | Falhar: cair para direta revelaria o IP sem aviso |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Teste de privacidade (tráfego) passou com um proxy real
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-23 | Criação, depois da D-19 = A |
