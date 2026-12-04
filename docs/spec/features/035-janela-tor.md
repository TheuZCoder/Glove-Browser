# FEAT-035 — Janela Tor

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/035-janela-tor` |
| **Requisitos** | RF-PRV-10 (etapa 2), RF-PRV-02, RF-PRV-04 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 5 |
| **ADRs relacionados** | ADR-0006 (etapa 2), D-19 = A, ADR-0005 (requisições) |
| **Autor / data** | Glove · 2026-11-23 |

## 1. Problema

O proxy da FEAT-033 depende de o usuário ter um proxy. Quem quer esconder o IP sem configurar nada não tinha como, a não ser trocando de navegador.

## 2. Objetivo e fora de escopo

**Objetivo:** "Nova janela Tor" abre uma janela privada cujas páginas saem pela rede Tor:
- o Glove inicia o `tor` oficial que vem no instalador, só enquanto houver uma janela Tor aberta. A primeira janela inicia o processo e a última o encerra;
- a janela mostra "Conectando à rede Tor… N%" e só carrega páginas depois de conectar;
- cada site sai por um circuito próprio (`IsolateDestAddr`);
- os nomes dos sites são resolvidos pelo Tor, e o WebRTC não manda UDP fora do proxy;
- é uma janela privada: nada vai para o disco, e tudo é apagado ao fechar (RF-PRV-02);
- se o tor cair, as páginas falham. O Glove nunca sai direto, e o botão "Tentar de novo" reinicia o tor.

A janela diz que **oculta o IP dos sites**, nunca que é "anônima", e indica o Tor Browser para anonimato forte (ADR-0006).

**Fora de escopo:**
- Pontes e pluggable transports (obfs4, Snowflake), para redes que bloqueiam o Tor. Ficam fora do pacote por enquanto.
- macOS (D-03).

## 3. O binário

- `npm run tor:fetch` (`scripts/fetch-tor.mjs`) baixa o Tor Expert Bundle de `dist.torproject.org`, na versão estável mais nova (ou em `TOR_BUNDLE_VERSION`).
- O pacote só entra se `gpg --verify` der assinatura válida da chave **Tor Browser Developers** `EF6E 286D DA85 EA2A 4BA7 DE68 4E2C 6E87 9329 8290`. A chave fixada é a âncora de confiança, venha o arquivo da chave de onde vier (`config/tor-bundle.ts`, com teste).
- Vão para `resources/tor/` só o executável com as bibliotecas e o GeoIP. A saída também grava `LICENSE.tor.txt` e `tor-bundle.json` (versão e SHA-256). O electron-builder copia essa pasta para o instalador.
- O workflow de release roda `tor:fetch` antes de empacotar.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | um pacote com assinatura de outra chave, ou sem assinatura válida | o build roda `tor:fetch` | o build falha e nada é copiado | unitário |
| CA-02 | nenhuma janela Tor aberta | o usuário abre uma | o tor inicia, a janela mostra o progresso e carrega a página só no fim | unitário e E2E |
| CA-03 | uma janela Tor | a página abre um site pelo nome | o pedido chega pelo SOCKS do tor, com o nome (DNS pelo Tor) | E2E |
| CA-04 | duas janelas Tor | o usuário fecha as duas | o tor só termina na última, e a pasta de dados é apagada | unitário |
| CA-05 | o tor cai | a página navega | a página falha, nada sai direto, e "Tentar de novo" reinicia o tor | unitário e E2E |
| CA-06 | uma janela Tor | a página junta candidatos WebRTC | nenhum IP aparece | E2E |
| CA-07 | o Glove é morto | — | o tor sai sozinho (`__OwningControllerProcess`) | manual |

## 5. Design técnico

| Camada | Arquivo | Responsabilidade |
|---|---|---|
| `config` | `tor-bundle.ts` | URLs, versão, chave fixada e leitura do `VALIDSIG` do gpg |
| `scripts` | `fetch-tor.mjs` | Baixar, conferir, extrair |
| `domain` | `tor.ts` | Linha de comando do tor e leitura do progresso |
| `application` | `tor-service.ts` | Um processo para todas as janelas Tor, estado, tentar de novo |
| `infrastructure` | `tor/tor-process.ts` | `spawn`, pasta de dados temporária, porta livre |
| `main` | `index.ts` | Janela Tor = janela privada com o proxy `socks5://127.0.0.1:porta`; a navegação espera o tor |
| `ui` | barra, nova guia | Botão "Nova janela Tor", aviso de conexão e "Tentar de novo" |

A sessão da janela Tor recebe o proxy antes do primeiro pedido, apontando para a porta que o tor vai abrir. Enquanto o tor não está pronto, um pedido que escape falha (`ERR_PROXY_CONNECTION_FAILED`) em vez de sair direto.

Nos testes, `--glove-test-tor=<script>` (só fora do app instalado) troca o tor por `tests/fixtures/fake-tor.mjs`, que fala SOCKS5 e anuncia o progresso como o tor.

## 6. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | No build, fora do app: o download do pacote e da chave. No app, o tor só conecta à rede Tor quando o usuário abre uma janela Tor (linha nova no ADR-0005). |
| Grava algo em disco? | Só a pasta de dados temporária do tor, apagada ao fechar a última janela Tor. A janela é privada. |
| Expõe algo novo à página web ou à UI via IPC? | Para a UI, `window:open-tor` e `tor:retry`, com remetente conferido pelo roteador. Nada para as páginas. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU | Zero sem janela Tor aberta. Com uma janela aberta, um processo tor (~30–60 MB), encerrado com a última janela. |
| Algum dado pode ir para log? | Só "o processo tor terminou". A saída do tor não vai para o log. |

## 7. Homologação

- [ ] `npm run tor:fetch` no Windows e no Linux, com a assinatura conferida
- [ ] Conferir as licenças das bibliotecas que vêm no Expert Bundle (OpenSSL, libevent, zlib, zstd) e incluir as que faltarem nos avisos
- [ ] Abrir check.torproject.org numa janela Tor
- [ ] Teste de vazamento de DNS e WebRTC com um sniffer
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-23 | Criação, depois da escolha "Janela Tor" |
| 2026-11-30 | "Nova identidade" saiu de "Fora de escopo": feita na FEAT-116 |
