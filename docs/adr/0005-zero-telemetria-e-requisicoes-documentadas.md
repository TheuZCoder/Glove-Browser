# ADR-0005 — Zero telemetria e lista fechada de requisições do navegador

**Status:** Proposto
**Data:** 2026-11-16
**Requisitos afetados:** RF-PRV-01, RF-PRV-08, RF-ADB-05, RF-UPD-03

## Contexto
O pilar de privacidade proíbe telemetria comportamental. Chromium e Electron têm serviços que fazem requisições por conta própria (dicionários do verificador ortográfico, pré-busca de DNS, `crashReporter` se ativado), e o bloqueador baixa listas.

## Decisão (proposta)
O navegador só pode fazer, sem ação explícita do usuário, as requisições desta tabela. Qualquer nova entrada exige novo ADR.

| Requisição | Destino | Dados enviados | Frequência | Pode desligar |
|---|---|---|---|---|
| Baixar listas de filtros (motor principal) | `raw.githubusercontent.com` (repositório público `ghostery/adblocker`) | Nenhum identificador; apenas o GET dos arquivos | No máximo uma vez a cada 24 h, quando as listas em uso têm mais de 24 h. O instalador traz listas embutidas, então a primeira execução não depende da rede (FEAT-003) | Sim: "Atualizar listas automaticamente" no painel de proteção |
| Baixar listas de privacidade (classificador do contador, FEAT-001) | Mesmo destino | Mesmo acima: EasyPrivacy e uBO privacy | Junto com a atualização acima | Sim, pelo mesmo interruptor |
| Verificar atualização do Glove (FEAT-027) | `github.com/TheuZCoder/Glove-Browser` (feed de releases, `latest.yml` e o instalador novo) | Nenhum identificador; só a versão pedida no caminho e os cabeçalhos padrão | 1 min depois de abrir e a cada 24 h, só no app instalado | Sim, em Configurações → Atualizações |
| Conectar à rede Tor (FEAT-035) | Relays da rede Tor, escolhidos pelo `tor` oficial | O que o tor manda para montar circuitos; nenhum dado do Glove | Só enquanto houver uma janela Tor aberta | Sim: não abrir janela Tor; fechar a última encerra o tor |
| Baixar listas personalizadas (FEAT-032) | Só os endereços `https://` que o próprio usuário adicionou | Nenhum identificador; GET sem cookies | Ao adicionar a lista e, depois, no máximo uma vez a cada 24 h | Sim: remover a lista, ou o mesmo interruptor das listas embutidas |
| Resolver nomes por DNS sobre HTTPS (FEAT-040) | Só o servidor que o usuário escolheu em Configurações → DNS seguro (Quad9, Mullvad, Cloudflare ou um endereço próprio). No padrão ("DNS do sistema"), nenhum: o DoH fica desligado, inclusive a troca automática do Chromium por `dns.google` | O nome de cada site aberto nas janelas sem proxy, como qualquer DNS faria; nenhum identificador do Glove | A cada nome a resolver | Sim: voltar para "DNS do sistema" |
| Baixar listas de sites perigosos (FEAT-119, [ADR-0021](0021-lista-de-sites-perigosos-no-computador.md)) | `malware-filter.gitlab.io` (listas públicas do URLhaus e de phishing) | Nenhum identificador; só o GET dos dois arquivos | No máximo uma vez a cada 24 h, junto com as listas de filtros | Sim, pelo mesmo interruptor das listas |

Proibido por padrão:
- `crashReporter` (nunca envia; se um dia existir, será local e com envio manual).
- Download automático de dicionários (`session.setSpellCheckerDictionaryDownloadURL` apontando para lugar nenhum até o usuário ativar).
- Pré-busca de DNS e pré-conexão especulativa (`session.setPreconnect`/flags do Chromium), salvo decisão futura.
- Sugestões de busca enviadas ao buscador enquanto digita (opt-in em RF-DAT-04).
- Favicons ou miniaturas buscados de serviços de terceiros na nova guia.

> Correção (2026-11-16, FEAT-001): a versão anterior desta tabela dizia "CDN da Ghostery". O `fromPrebuiltAdsAndTracking` da versão 2.x baixa as listas de `raw.githubusercontent.com`.

> Correção (2026-11-24, FEAT-039): o teste automatizado mostrou que `setSpellCheckerEnabled(false)` não impedia o download do dicionário: toda sessão nova pedia `https://redirector.gvt1.com/edgedl/chrome/dict/<idioma>.bdic` ao Google. A sessão agora também fica sem idiomas (`setSpellCheckerLanguages([])`). A pré-busca de DNS pedida pela página (`<link rel="dns-prefetch">`) também resolvia o nome; ela é desligada com `--blink-settings=dnsPrefetchingEnabled=false`. `<link rel="preconnect">` não abre conexão no Electron.

## Consequências
- Teste automatizado de privacidade (Fase 1): inicia o app com proxy de captura, sem abrir sites, e falha se aparecer requisição fora da tabela. Implementado no FEAT-039 com o log de rede do Chromium (`--log-net-log`, todas as sessões, inclusive resoluções de nome) e um gancho no Node do processo principal, em vez de um proxy: um proxy esconderia as resoluções de nome.
- Atalhos da nova guia não podem carregar ícones remotos.
- O usuário confere a tabela sozinho (FEAT-051): a página "O que o Glove enviou" lista cada pedido do `fetch` do processo principal, da sessão do `electron-updater` e da sessão da interface, com a linha desta tabela que o autoriza. Pedido fora dela aparece em destaque. O DNS sobre HTTPS não aparece pedido a pedido (o Chromium resolve por dentro); a página diz qual servidor está em uso.
