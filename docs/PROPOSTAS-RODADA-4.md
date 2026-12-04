# Propostas da 4ª rodada: leveza, privacidade e funções novas

**Status:** Proposto · **Data:** 2026-11-30 · **Pedido:** "Faça uma nova rodada de ideias" (Matheus)

Nada aqui está implementado. Cada item escolhido vira uma spec (`docs/spec/features/NNN-*.md`, com o próximo número livre na `develop` **na hora de abrir o PR**, porque as rotinas diárias também criam FEATs) e um PR para a `develop`, como sempre.

## Como a lista foi feita

1. Li a `develop` depois do PR #171: `TODO.md`, as três rodadas anteriores (`IDEIAS-INEDITAS.md`, `PROPOSTAS-MELHORIAS.md`, `PROPOSTAS-RODADA-3.md`), as specs até a FEAT-112 e as execuções das rotinas diárias. Tirei tudo o que já existe ou já foi medido e descartado (Preact, páginas internas sob demanda, partida, `onHeadersReceived` só para documentos, `--disable-renderer-backgrounding`).
2. Conferi cada lacuna no código (`grep` em `src/`) e, quando dava, **no Electron 45.5 real** (Chromium 156, Linux, num `BrowserWindow` com `sandbox: true` servindo uma página em `localhost`). Os achados medidos estão marcados como **conferido**:
   - `document.browsingTopics`, `navigator.joinAdInterestGroup`, `navigator.runAdAuction`, `HTMLFencedFrameElement` e `IdentityCredential` **existem** nas páginas, e `joinAdInterestGroup` resolve sem erro (item 4);
   - `window.name` **sobrevive** à troca de site, tanto pela barra quanto por link; a opção do Chromium `ClearCrossSiteCrossBrowsingContextGroupWindowName` apaga só na navegação pela barra, não no clique em link (item 5);
   - o Glove aceita AV1, VP9 e H.264 em `MediaSource.isTypeSupported` (item 1);
   - a janela do Tor não tem porta de controle nem "Nova identidade" (FEAT-035 a deixou fora de escopo; item 8);
   - as listas do motor são `adsAndTrackingLists` do Ghostery (já com a `badware` do uBlock), sem lista de golpes e malware (item 7);
   - a faxina do FEAT-108 apaga cookies, dados e cache, mas não as permissões dadas ao site (item 6).
3. Cada item tem o custo de RAM e CPU, porque a leveza é a prioridade número um. "Estimado" é conta; o número de verdade sai da spec com o benchmark antes e depois, e o item é descartado se não ganhar.

**Referências de custo (benchmark de 2026-11-27, Linux x64):** 1 aba 311 MB; cada página simples a mais custa ~13 MB; um site real pesado custa de 50 a 300 MB. YouTube com 3 vídeos 720p no Windows do Matheus: Glove 22% de CPU contra 26% do Brave.

## Resumo

| # | Item | Tipo | RAM / CPU | Risco | Esforço |
|---|---|---|---|---|---|
| 1 | Vídeo pelo decodificador da placa de vídeo | Leveza (CPU) | **negativo**: estimado −30 a −70% da CPU do vídeo quando o site escolhe AV1 sem suporte da placa | Médio | P/M |
| 2 | Vídeos e posts incorporados só carregam ao clicar | Leveza + privacidade | **negativo**: estimado −30 a −80 MB por incorporado (um processo a menos) | Médio | M |
| 3 | Guardar as abas numa lista (e arquivar as esquecidas) | Leveza | **negativo**: a aba guardada custa uma linha, sem processo nem foto | Baixo | M |
| 4 | Desligar as APIs de anúncio do Chromium | Privacidade | 0; código a menos rodando | Baixo | P |
| 5 | Apagar o `window.name` ao trocar de site | Privacidade | 0 | Baixo | P |
| 6 | A faxina também tira permissões esquecidas | Privacidade + segurança | 0 | Baixo | P |
| 7 | Lista local de sites de golpe e malware | Segurança | estimado +0,3 a +1,5 MB no motor | Médio | P/M |
| 8 | Tor: "Nova identidade" e aviso de versão `.onion` | Privacidade | 0 em repouso | Baixo | P |
| 9 | Atalhos de busca na barra (`w termo`, `yt termo`) | Função | 0 | Baixo | P |
| 10 | Dica da aba com memória e botão de suspender | Interface + leveza | 0 em repouso | Baixo | P |
| 11 | Duas abas lado a lado (tela dividida) | Função | 0 a mais (são duas abas que já existiriam) | Médio | M |
| 12 | Motor de JavaScript econômico no perfil Economia (spike) | Leveza | a medir | Médio | P (spike) |

Esforço: P = um PR pequeno; M = um PR maior ou dois. Spike = medir antes; se não ganhar, vira só um registro no benchmark.

## Recomendação: começar por 1, 2 e 4

- **1 (vídeo pela placa):** vídeo é o maior gasto de CPU de quem usa o Glove, e o ganho aparece justamente nos computadores mais modestos, que são o público de um navegador leve.
- **2 (incorporados ao clicar):** o maior ganho de RAM da lista e, de quebra, o Facebook, o X e o TikTok param de saber quais páginas você lê.
- **4 (APIs de anúncio):** privacidade conferida no Electron real, um PR pequeno.

Depois, na ordem: 5, 3, 6, 8. O **7** depende do custo medido da lista. Os itens 9 a 11 são de interface e cabem na rotina de novas funções; o 12 cabe na rotina de RAM e CPU.

---

## 1. Vídeo pelo decodificador da placa de vídeo

**O que é.** O YouTube e outros sites perguntam ao navegador quais formatos ele toca e escolhem o mais moderno, quase sempre **AV1** e depois **VP9**. Quando a placa de vídeo não decodifica AV1 (a maioria das anteriores a 2020-2021), o Chromium decodifica no processador, e a CPU dispara. A opção "Vídeo pela placa de vídeo" (ligada nos perfis Economia e Equilíbrio) faz o Glove responder "não" para os formatos que `navigator.mediaCapabilities.decodingInfo` diz que **não são eficientes em energia** (`powerEfficient: false`) neste computador. O site cai para o próximo formato, que a placa decodifica.

**Benefício.** CPU e bateria em todo vídeo, sem perder qualidade (a resolução continua a mesma; só muda o formato). É a ideia da extensão h264ify, mas automática: o Glove pergunta ao próprio Chromium o que a placa aguenta, em vez de cortar tudo menos H.264.

**Custo.** Negativo. Estimado: decodificar 1080p AV1 no processador gasta de 30% a 70% de um núcleo a mais do que na placa. O número real sai do Windows do Matheus (o mesmo teste do YouTube de 2026-11-27, antes e depois).

**Risco.** Médio. A resposta fica num script da página (mundo principal, como a sonda do FEAT-057), que um site pode detectar como diferença do Chrome. Mitigação: só muda a resposta para formatos de vídeo que o próprio Chromium marca como ineficientes; a lista é calculada uma vez por sessão no processo principal e passada pronta, sem custo por página. Em computadores com AV1 na placa, nada muda.

**Esforço.** P/M. Spike de um dia no Windows primeiro (`decodingInfo` responde certo no Electron? o YouTube respeita?); se ganhar, a spec com o benchmark.

## 2. Vídeos e posts incorporados só carregam ao clicar

**O que é.** Um vídeo do YouTube, um post do X, do Instagram, do Facebook ou do TikTok, um mapa ou uma caixa de comentários (Disqus) dentro de outra página é um `iframe` de outro site. Com o isolamento de sites, **cada um vira um processo** com o player ou o script inteiro, mesmo que você nunca role até ele. O Glove troca esses `iframe`s por um retângulo do mesmo tamanho com o nome do serviço e o botão "Carregar vídeo do YouTube". Ao clicar, só aquele carrega. Uma exceção por site ("Sempre carregar neste site") fica no painel de proteção.

**Benefício.** RAM e CPU: uma notícia com dois vídeos e três posts incorporados abre com até cinco processos a menos. Privacidade: o serviço só fica sabendo que você leu a página se você clicar. O DuckDuckGo faz algo parecido só para o Facebook; aqui vale para a lista inteira.

**Custo.** Negativo, estimado −30 a −80 MB por incorporado não carregado (o processo do site de fora); medir com uma página local com 3 `iframe`s.

**Risco.** Médio. Uma lista de serviços precisa de manutenção (são poucos domínios de incorporação: `youtube.com/embed`, `youtube-nocookie.com`, `platform.twitter.com`, `instagram.com/embed`, `facebook.com/plugins`, `tiktok.com/embed`, `google.com/maps/embed`, `disqus.com/embed`). Sites que montam o player por script, sem `iframe`, ficam de fora.

**Esforço.** M. O `RequestGate` recusa o `subFrame` da lista (como já faz com a dieta e o modo cofre); o script cosmético da página põe o retângulo no lugar; o clique pede ao principal para liberar aquele quadro uma vez. Testes E2E com `iframe`s locais.

## 3. Guardar as abas numa lista (e arquivar as esquecidas)

**O que é.** Em duas etapas:

1. **"Guardar as abas desta janela"** (menu da aba e Ctrl+Shift+G): fecha todas as abas da janela, menos as fixadas, e grava título, endereço e ícone numa lista com a data ("Guardadas em 30/11, 14 abas"). A lista abre como página interna: abrir uma, abrir todas (elas voltam esperando, como as do FEAT-102) ou apagar.
2. **Arquivar abas esquecidas (opcional):** uma aba que você não abre há 7 dias (prazo configurável, desligado por padrão) vai sozinha para a lista.

**Benefício.** RAM. A aba suspensa (FEAT-007/052) ainda guarda a foto da página na memória e conta na barra; a guardada é uma linha num arquivo. Para quem acumula 50 abas "para ler depois", é a diferença entre uma barra ilegível e uma lista organizada.

**Custo.** Negativo; zero em repouso. A lista é lida só quando a página abre.

**Risco.** Baixo. A lista é das janelas normais só (a privada nunca guarda nada), fica no mesmo SQLite do histórico e é apagada junto quando o usuário pede.

**Esforço.** M: a etapa 1 é um PR; a 2, outro pequeno, reaproveitando o relógio da faxina (FEAT-108).

## 4. Desligar as APIs de anúncio do Chromium

**O que é.** O Chromium traz as APIs do "Privacy Sandbox", feitas para mostrar anúncios por interesse sem cookies: **Topics** (`document.browsingTopics`), **Protected Audience** (`navigator.joinAdInterestGroup`, `runAdAuction`), quadros cercados (`<fencedframe>`) e o FedCM (`IdentityCredential`). **Conferido no Electron 45.5:** todas existem nas páginas do Glove, e `joinAdInterestGroup` aceita o pedido sem erro. O Glove desliga as de anúncio na partida (`disable-blink-features`/`disable-features`, como já faz com o `FontAccess`).

**Benefício.** Privacidade: nenhum site consegue usar o navegador para leilão de anúncio ou para guardar seus "interesses", mesmo se o Electron ligar algo numa versão futura. Também há menos código que um site pode chamar (superfície de ataque).

**Custo.** Zero.

**Risco.** Baixo. O FedCM é usado por alguns logins ("Entrar com o Google" sem pop-up); por isso ele fica de fora deste item e só entra se a spec mostrar que o login cai para o pop-up normal. Um teste E2E (como o `privacy.spec.ts`) falha se alguma API voltar a aparecer.

**Esforço.** P.

## 5. Apagar o `window.name` ao trocar de site

**O que é.** `window.name` é um texto que a página grava na aba e que **continua lá depois que a aba muda de site**. Rastreadores usam isso para passar um identificador de um site para o outro sem cookies. O Firefox e o Safari apagam ao trocar de site. **Conferido no Electron 45.5:** no Glove, o valor sobrevive à navegação pela barra e por clique em link. A opção do Chromium `ClearCrossSiteCrossBrowsingContextGroupWindowName` resolve só a navegação pela barra; para os links, o script da página (que já roda no início de cada documento) apaga o nome quando o site do documento for diferente do anterior daquela aba, que o principal informa.

**Benefício.** Privacidade: fecha um canal de rastreio que passa por cima do bloqueio de cookies de terceiros.

**Custo.** Zero; uma comparação de site por navegação.

**Risco.** Baixo. Pouquíssimos sites dependem de `window.name` entre sites diferentes (o uso antigo era passar dados para pop-ups, que continua valendo no mesmo site).

**Esforço.** P. Teste E2E com dois servidores locais (`localhost` e `127.0.0.1`), pela barra e por link.

## 6. A faxina também tira permissões esquecidas

**O que é.** Hoje a faxina (FEAT-108) apaga os dados de um site que você não visita há 90 dias, mas a **permissão** que você deu a ele (câmera, microfone, localização, notificações) continua valendo. Com este item, a mesma faxina tira também as permissões, e o diário de permissões (FEAT-062) registra "Permissão retirada: site não visitado há 90 dias". O Chrome faz isso no "Safety Check"; aqui segue o prazo que o usuário já escolheu.

**Benefício.** Privacidade e segurança: um site esquecido, que pode até mudar de dono, não liga sua câmera com uma permissão de dois anos atrás.

**Custo.** Zero; a faxina já roda uma vez por dia.

**Risco.** Baixo: o site pergunta de novo na próxima visita.

**Esforço.** P.

## 7. Lista local de sites de golpe e malware

**O que é.** O Glove não usa o Safe Browsing do Google (mandaria endereços para fora). As listas atuais bloqueiam anúncios, rastreadores e a `badware` do uBlock, mas não têm uma lista de **sites de golpe e de distribuição de malware**, que mudam todo dia. Proposta: acrescentar ao motor a "Malicious URL Blocklist" (dados do URLhaus, abuse.ch) e, se o custo permitir, a "Phishing URL Blocklist" do mesmo autor, ambas no formato do uBlock e atualizadas com as outras listas. Um site bloqueado como página inteira mostra a página de erro do Glove "Site perigoso", com "Voltar" (padrão) e "Abrir mesmo assim".

**Benefício.** Segurança contra o golpe mais comum (link falso de banco, de entrega, de premiação), sem mandar nada para servidor nenhum: a lista mora no computador.

**Custo.** Estimado +0,3 MB (malware) a +1,5 MB (com phishing) no motor do bloqueador. **Medir na spec**, como foi feito com a lista de avisos de cookies (FEAT-079), e ficar só com a de malware se a de phishing pesar demais.

**Risco.** Médio: falso positivo bloqueia um site legítimo (por isso o "Abrir mesmo assim" e a exceção por site); conferir a licença das listas (o autor publica em CC0/MIT) e anotar em `THIRD_PARTY_NOTICES`.

**Esforço.** P/M: a lista entra em `filter-lists.ts`; a página "Site perigoso" reaproveita as páginas de erro (FEAT-014).

## 8. Tor: "Nova identidade" e aviso de versão `.onion`

**O que é.** Duas coisas que o Tor Browser tem e a janela do Tor do Glove ainda não:

- **"Nova identidade"** (botão no menu da janela do Tor): fecha as abas da janela, apaga a sessão dela e reinicia o `tor`, que monta circuitos novos. Os sites deixam de conseguir ligar o que você fez antes com o que fará depois. Reiniciar o processo evita abrir uma porta de controle (mais simples e sem senha para guardar).
- **Versão `.onion`:** quando o site responde com o cabeçalho `Onion-Location`, a barra mostra ".onion disponível"; um clique abre a versão `.onion`, que não passa por nó de saída.

**Benefício.** Privacidade na janela do Tor, sem trocar de navegador.

**Custo.** Zero em repouso; o cabeçalho é lido no `onHeadersReceived` que o Glove já tem, só nas janelas do Tor.

**Risco.** Baixo. A "Nova identidade" leva alguns segundos (o `tor` precisa montar circuitos de novo); a janela mostra o mesmo "Conectando ao Tor" da abertura. A janela continua dizendo que **oculta o IP**, nunca que é anônima (ADR-0006).

**Esforço.** P. Atualizar a FEAT-035 (tira "Nova identidade" de "Fora de escopo").

## 9. Atalhos de busca na barra (`w termo`, `yt termo`)

**O que é.** Digitar `w gato` na barra busca "gato" na Wikipédia; `yt`, no YouTube; `m`, no mapa (OpenStreetMap); `gh`, no GitHub. A lista vem pronta, curta, e o usuário pode criar os seus nas configurações (atalho + endereço com `%s`). A sugestão da barra mostra "Buscar na Wikipédia" antes de Enter.

**Benefício.** Rapidez, e privacidade: o "!w" do DuckDuckGo passa a busca pelo servidor do DuckDuckGo; aqui a troca acontece no próprio Glove e vai direto ao site escolhido.

**Custo.** Zero; uma tabela pequena nas preferências.

**Risco.** Baixo. Conflito com endereços de uma palavra (`w` sozinho): o atalho só vale com espaço e termo depois.

**Esforço.** P. Função pura de interpretar o texto da barra, com testes; uma seção nas configurações.

## 10. Dica da aba com memória e botão de suspender

**O que é.** Parar o mouse sobre uma aba por meio segundo mostra uma dica com o título inteiro, o domínio e **quanto a aba gasta de memória** agora ("Este site: 184 MB"), e um botão "Suspender". Hoje só há o `title` nativo com o endereço, e a memória só aparece no gerenciador de tarefas (FEAT-031).

**Benefício.** Leveza ao alcance do usuário: quem vê que uma aba pesa 400 MB suspende na hora. É também onde a aba suspensa diz "Suspensa: não gasta memória".

**Custo.** Zero em repouso. A memória é lida uma vez quando a dica abre (`app.getAppMetrics`, só do processo daquela aba), sem atualização periódica.

**Risco.** Baixo. Abas do mesmo site dividem um processo (FEAT-064): a dica diz "Este site, em 3 abas: 210 MB" em vez de inventar um número por aba.

**Esforço.** P. Acessível pelo teclado (a dica abre também com o foco na aba).

## 11. Duas abas lado a lado (tela dividida)

**O que é.** "Dividir com a aba ao lado" (menu da aba) mostra duas abas na mesma janela, lado a lado, com uma divisória que se arrasta. Ctrl+clique numa segunda aba também divide. A barra de endereço vale para a metade com foco. Fechar uma das duas ou "Desfazer divisão" volta ao normal.

**Benefício.** Comparar produtos, ler e escrever, ver um vídeo e uma página, sem abrir uma segunda janela (cada janela custa uma interface a mais). Chrome, Edge e Vivaldi já têm; é a função de interface mais pedida que o Glove ainda não tem.

**Custo.** Zero a mais: são duas abas que já existiriam. A segunda aba deixa de ser de fundo, então não é congelada (FEAT-095) enquanto está visível.

**Risco.** Médio: mexe no cálculo da área da página (`page-bounds.ts`), nos painéis ao lado (FEAT-075) e na tela cheia (BUG-006). Precisa de spec com os casos de borda.

**Esforço.** M.

## 12. Motor de JavaScript econômico no perfil Economia (spike)

**O que é.** O V8 tem opções para gastar menos memória em troca de um pouco de velocidade, como `--optimize-for-size` (prefere código menor e coleta de lixo mais cedo). Como as opções do V8 valem para todos os processos (motivo de o JIT por site ter ficado fora do FEAT-060), a ideia é ligar **só quando o perfil Economia estiver escolhido**, na partida. O spike mede RAM e tempo de carregamento com o benchmark de 10 e 30 abas e com dois sites pesados.

**Benefício.** RAM em todas as abas de quem escolheu Economia.

**Custo.** A medir. **Descartar se ganhar menos de 3% da RAM** com 30 abas ou se o carregamento piorar mais de 10%.

**Risco.** Médio: opções do V8 mudam entre versões do Electron; um teste precisa confirmar que a opção ainda vale a cada atualização.

**Esforço.** P (spike).

---

## Sobreposição com as rotinas diárias

As três rotinas (RAM/CPU 8:47, aparência 14:07, novas funções 18:43) escolhem uma melhoria pequena por dia. Para não haver dois PRs da mesma coisa:

- os itens **1 e 12** combinam com a rotina de RAM e CPU;
- os itens **5, 6, 9 e 10** combinam com a de novas funções; o **10** também com a de aparência;
- o que o Matheus escolher desta lista sai das rotinas, e as rotinas conferem este arquivo antes de escolher.

## Ficaram de fora

- **Client Hints completos (`getHighEntropyValues`):** conferido que mostram a versão exata do Chromium, mas a FEAT-034 decidiu não mexer para não ficar diferente do Chrome; continua valendo.
- **Criptografia do nome do site no TLS (ECH):** o Chromium usa quando o DNS seguro (FEAT-040) está ligado, mas não conferi no Electron; vale um teste E2E, que cabe na rotina de novas funções.
- **Código QR do endereço:** útil para passar a página ao celular, mas precisa de uma dependência ou de um codificador próprio para pouco uso.
- **Tradução de páginas:** precisa de um servidor de tradução (o texto da página sairia do computador) ou de um modelo local pesado; vai contra os dois pilares.
- **Picture-in-picture, gerenciador de senhas, grupos de abas e contêineres:** os motivos das rodadas anteriores continuam valendo.
