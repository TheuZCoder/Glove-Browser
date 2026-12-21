# 01 — Requisitos

**Status:** Proposto · **Última revisão:** 2026-11-16

Cada requisito tem um ID estável (`RF-<área>-NN` funcional, `RNF-<área>-NN` não funcional), uma prioridade e critérios de aceite. Testes e tarefas do `TODO.md` referenciam esses IDs.

**Prioridade (MoSCoW):** **M** = obrigatório para 1.0 · **S** = deveria ter · **C** = poderia ter · **W** = não terá agora.

**Fase** indica em que fase do `TODO.md` o requisito é entregue. "✅ MVP" significa que o código atual já cobre o essencial, mas pode precisar de refatoração.

---

## Requisitos funcionais

### NAV — Navegação e abas

| ID | Requisito | Prior. | Fase | Critérios de aceite |
|---|---|---|---|---|
| RF-NAV-01 | Barra de endereço resolve URL ou pesquisa | M | ✅ MVP | Domínio sem esquema abre em `https://`; texto livre abre o buscador padrão; `javascript:`, `file:`, `data:` e `chrome:` são rejeitados com mensagem clara |
| RF-NAV-02 | Abrir, fechar, alternar e reordenar abas | M | ✅ MVP (sem reordenar) | Ctrl+T, Ctrl+W, Ctrl+Tab/Ctrl+Shift+Tab, clique do meio fecha; arrastar reordena; abas que não cabem rolam (roda do mouse) e a ativa fica sempre à vista (BUG-009) |
| RF-NAV-03 | Voltar, avançar, recarregar, parar | M | ✅ MVP | Botões e atalhos refletem `canGoBack/canGoForward`; Ctrl+Shift+R recarrega ignorando cache |
| RF-NAV-04 | Pop-ups e `window.open` viram abas, sujeitos a bloqueio de pop-up | M | 2 | Pop-up sem gesto do usuário é bloqueado e sinalizado; com gesto, abre em nova aba; fluxos OAuth (login com Google/GitHub) funcionam |
| RF-NAV-05 | Restaurar abas da última sessão (opcional) | S | 3 | Desativado por padrão; quando ativado, reabre URLs das abas normais (nunca privadas) |
| RF-NAV-06 | Reabrir aba fechada | S | 3 | Ctrl+Shift+T reabre a última aba fechada da sessão atual; o menu da aba lista as 10 últimas fechadas da janela e reabre uma específica (FEAT-147) |
| RF-NAV-07 | Buscar na página | M | 2 | Ctrl+F abre busca com contagem de ocorrências e navegação entre elas |
| RF-NAV-08 | Zoom por site | S | 3 | Ctrl+/Ctrl-/Ctrl0; nível lembrado por domínio (exceto no modo privado) |
| RF-NAV-09 | Páginas de erro próprias | M | 2 | Falha de DNS, TLS ou conexão mostra página do Glove com explicação e ação "tentar novamente" |
| RF-NAV-10 | Escolha de buscador padrão | M | 2 | Lista curta de buscadores com foco em privacidade; trocar não exige reiniciar (ver D-07) |
| RF-NAV-11 | Recuperar aba que caiu ou travou | M | 7 | Página que cai, fica sem memória ou para de responder mostra página do Glove com explicação; "tentar novamente" recarrega num processo novo (FEAT-044) |
| RF-NAV-12 | Aparência clara, escura ou do sistema | S | 10 | Trocar vale na hora para a interface e para o `prefers-color-scheme` dos sites; janela privada sempre escura; escurecer sites sem tema escuro é opcional e vale ao reiniciar (FEAT-065) |
| RF-NAV-13 | Painéis da barra não congelam a página | S | 12 | Com Proteção, Downloads ou Pop-ups abertos, a página continua viva ao lado do painel, sem foto no lugar (FEAT-075, ADR-0019) |
| RF-NAV-14 | Silenciar a aba que toca som | S | 13 | A aba que toca som mostra um alto-falante; um clique nele ou Ctrl+M na aba ativa silencia, e a aba continua silenciada nas próximas páginas e ao acordar da suspensão (FEAT-077) |
| RF-NAV-15 | Configurações fáceis de achar | S | 14 | Seções em grupos com nome, navegação lateral que marca o grupo visível, busca sem acento nem caixa e opções no padrão de teclado do `radiogroup` (FEAT-081) |
| RF-NAV-16 | Vídeo em tela cheia cobre a tela | M | 17 | A página que pede tela cheia cobre a janela inteira, sem a barra do navegador; Esc ou trocar de aba volta ao normal (BUG-006) |
| RF-NAV-17 | Menu do botão direito | M | 17 | Clique direito em link, imagem, campo, seleção ou página mostra os itens que servem para eles; link aberto pelo menu, Ctrl+clique ou clique do meio entra em segundo plano ao lado da aba ativa (FEAT-085) |
| RF-NAV-18 | Atalhos comuns de navegador | S | 17 | F5, Ctrl+Shift+R/Ctrl+F5 sem cache, Ctrl+1..8 e Ctrl+9 para as abas, Esc para o carregamento só enquanto carrega, F11 para tela cheia (FEAT-087) |
| RF-NAV-19 | Ícone do site nas abas | S | 17 | A aba mostra o ícone da página, baixado só do mesmo site (ou `/favicon.ico`), sem cookies, reduzido a 32 px e só na memória; sem ícone, o globo (FEAT-089) |
| RF-NAV-20 | Fixar aba e menu da aba | S | 17 | Botão direito na aba: recarregar, duplicar, fixar, silenciar, fechar, fechar outras, fechar à direita, reabrir fechada. A fixada fica à esquerda só com o ícone, não fecha com Ctrl+W, Delete nem clique do meio, não suspende sozinha (RF-RES-02) e volta fixada na sessão (FEAT-090) |
| RF-NAV-21 | Imprimir e salvar a página | S | 17 | Ctrl+P abre o diálogo de impressão do sistema (com salvar como PDF); Ctrl+S baixa a página pelo gerenciador de downloads; os dois também no menu do botão direito (FEAT-091) |
| RF-NAV-22 | Corrigir ortografia com o corretor do sistema | C | 17 | Opção desligada por padrão, só no Windows e no macOS, onde o corretor é do próprio sistema; sugestões e "adicionar ao dicionário" no botão direito; nunca baixa dicionários (RF-PRV-08); no Linux não existe (FEAT-099) |
| RF-NAV-23 | Buscar nas abas abertas | S | 19 | Ctrl+Shift+A ou o botão da barra abrem uma lista das abas da janela, inclusive suspensas, filtrada pelo título e pelo endereço sem ligar para acento; setas escolhem, Enter vai para a aba e cada linha fecha a sua (FEAT-106) |
| RF-NAV-24 | PDF abre na aba | S | 19 | Link para PDF abre o leitor do Chromium na própria aba, sem download; os processos do leitor fecham quando a aba sai do PDF (FEAT-109) |
| RF-NAV-25 | Capturar a página | S | 19 | Ctrl+Shift+S salva a área visível como PNG; o menu da página oferece a área visível ou a página inteira (até 16 384 px). O arquivo passa pelo gerenciador de downloads; páginas internas e do cofre não capturam (FEAT-110) |
| RF-NAV-26 | Atalhos de busca na barra | S | 20 | "palavra termo" busca direto no site do atalho, decidido no Glove: `w`, `yt`, `m` e `gh` prontos, e os do usuário nas configurações, por cima dos prontos; a primeira sugestão mostra a busca (FEAT-117) |
| RF-NAV-27 | Menu do botão direito na barra de endereço | S | 18 | Recortar, copiar, colar, "Colar e ir para …" (ou "Colar e pesquisar" para texto que não é endereço) e selecionar tudo; os outros campos de texto da interface ganham o menu de edição (FEAT-144) |
| RF-NAV-40 | Modo mini (vídeo flutuante) | S | 21 | Com um vídeo tocando, o botão da barra ou Ctrl+Shift+M põem o vídeo numa janelinha sempre por cima, no canto da tela, mesmo que o site proíba; com "Modo mini automático" (ligado por padrão), trocar de aba, minimizar ou ir para outro programa (um jogo) abre sozinho e voltar devolve o vídeo à página. A aba no modo mini não congela nem é suspensa (FEAT-125) |
| RF-NAV-41 | Duas abas lado a lado | S | 20 | Ctrl+clique numa segunda aba, ou o menu da aba, mostra as duas na mesma janela com uma divisória que se arrasta (ou pelas setas) entre 20% e 80%; a barra de endereço vale para a metade com foco; ativar outra aba, fechar uma das duas ou "Desfazer divisão" volta ao normal. Nenhum processo a mais (FEAT-123) |
| RF-NAV-42 | Lista dos atalhos de teclado | S | 16 | Configurações → Geral → "Atalhos do teclado" lista, em quatro grupos, todo atalho do Glove com as teclas, lido da mesma tabela que o principal executa; a busca das configurações acha a lista pelo nome da ação ("zoom", "modo mini") (FEAT-146) |
| RF-NAV-43 | Nova janela e reabrir janela fechada | S | 18 | Ctrl+N, ou "Nova janela" no menu da aba, abre uma janela normal; fechar uma janela normal guarda na memória as abas dela (as 5 últimas janelas); Ctrl+Shift+T numa janela normal sem aba fechada a reabre, e "Abas fechadas recentemente" a lista; privadas e Tor nunca entram; apagar o histórico as esquece (FEAT-148) |
| RF-NAV-44 | Controle virtual de mouse e teclado | C | 22 | Nos sites que o usuário liga pelo escudo (só na janela normal), a página vê um controle de Xbox em `getGamepads()`: WASD no analógico esquerdo, o mouse no direito, botões do mouse nos gatilhos, teclas trocáveis e sensibilidade nas configurações. Um aviso na página prende o mouse; Esc solta e zera tudo. Nos outros sites nada é carregado (FEAT-152) |
| RF-NAV-45 | Abrir em nova aba pelas listas | S | 16 | Nos favoritos, no histórico e nos sites da nova guia, Ctrl+clique (Cmd no macOS), clique do meio ou Ctrl+Enter no item focado abrem o endereço numa aba nova, sem trocar de aba nem fechar a lista; o clique normal continua abrindo na aba atual; a lista dos atalhos das configurações explica (FEAT-153) |
| RF-NAV-46 | Completar o domínio na barra | S | 18 | Ao digitar letra por letra o começo do domínio de uma página das sugestões (aba aberta, favorito ou histórico), a barra completa o domínio (sem caminho, na forma digitada: com ou sem `www.` e `https://`) com o resto selecionado; Enter abre, seta para a direita ou End aceita, Backspace/Delete apaga só o completado; colar, apagar, IME, texto com espaço ou com `/` não completam; domínio disfarçado (FEAT-100) nunca completa; `site.com:8080` digitado abre o site (FEAT-154) |
| RF-NAV-47 | Lista de páginas no Voltar e no Avançar | S | 18 | Clique direito, tecla de menu ou segurar meio segundo no Voltar ou no Avançar mostra até 15 páginas para trás ou para a frente da aba ativa, pelo título (sem título, o site), da mais perto para a mais longe; escolher uma pula direto para ela; "Mostrar todo o histórico" abre a página de histórico; clique rápido continua voltando uma página (FEAT-158) |
| RF-NAV-48 | Atalhos de outros navegadores | S | 16 | Ctrl+J abre a lista de downloads, mesmo vazia (com aviso) e com o foco nela; Ctrl+Shift+Delete abre as configurações em "Limpar dados de navegação"; Alt+D e F6 vão à barra de endereço; Alt da tabela exige Alt sem Ctrl, para o AltGr seguir escrevendo (FEAT-161) |
| RF-NAV-49 | Abrir o endereço selecionado | S | 18 | Com um endereço escrito como texto selecionado fora de um link (`exemplo.com/x`, `https://…`, `localhost:3000`, IP), o menu do botão direito mostra primeiro "Abrir "…" em nova aba" e abre em segundo plano, ao lado; parênteses, aspas e pontuação da frase em volta ficam de fora; sem `http(s)://`, só sufixo público de verdade conta (`package.json` não); só http(s) (FEAT-164) |

### ADB — Bloqueador de anúncios e rastreadores

| ID | Requisito | Prior. | Fase | Critérios de aceite |
|---|---|---|---|---|
| RF-ADB-01 | Bloqueio de requisições de anúncios e rastreadores ativo por padrão | M | ✅ MVP | Na primeira execução, requisições a domínios das listas são canceladas sem ação do usuário |
| RF-ADB-02 | Filtros cosméticos (ocultar elementos de anúncio) | M | ✅ MVP | Elementos que casam com regras cosméticas não aparecem; sem "flash" visível em página de teste |
| RF-ADB-03 | Contador de bloqueios por aba e total da sessão | M | 2 | Ícone de proteção mostra o número de bloqueios da aba atual; painel separa anúncios e rastreadores |
| RF-ADB-04 | Exceções por site | M | 2 | Usuário desliga a proteção para um domínio; a decisão persiste (exceto em modo privado) e é listada nas configurações |
| RF-ADB-05 | Atualização das listas de filtros | M | 2 | Listas atualizam em intervalo configurável; falha de atualização mantém a última lista válida e informa o estado (ver D-05) |
| RF-ADB-06 | Estado honesto da proteção | M | ✅ MVP | A interface só mostra "Protegido" quando o motor está carregado e ativo naquela aba |
| RF-ADB-07 | Listas personalizadas e regras do usuário | C | 4 | Usuário adiciona URL de lista ou regra manual no formato ABP/uBO; regra inválida é rejeitada com erro |
| RF-ADB-08 | Bloqueio de anúncios em vídeo (YouTube etc.) | S | 3 | Melhor esforço, documentado como tal; sem prometer 100% |
| RF-ADB-09 | Esconder avisos de cookies | S | 13 | Nos sites da lista "Cookie Notices" do uBlock Origin, o aviso de cookies some sem o Glove clicar em "aceitar"; a exceção por site desliga, como o resto do bloqueio (FEAT-079) |
| RF-ADB-10 | Esconder um elemento pelo botão direito | S | 17 | "Esconder este elemento…" monta `host##seletor` do elemento clicado, mostra a regra para confirmar e grava nas regras pessoais (RF-ADB-07); some na hora e nas próximas visitas; só na janela normal (FEAT-094) |
| RF-ADB-11 | Sites de golpe e malware | M | 20 | Página ou frame de site das listas públicas do URLhaus e de phishing não abre; a página vira "Site perigoso" com "Voltar" e "Abrir mesmo assim" (até fechar o Glove). A lista é conferida no computador, num índice de ~1,2 MB, e atualiza com as listas de filtros (FEAT-119, ADR-0021) |

### PRV — Privacidade

| ID | Requisito | Prior. | Fase | Critérios de aceite |
|---|---|---|---|---|
| RF-PRV-01 | Zero telemetria | M | 1 | Nenhuma requisição a servidores do projeto ou de terceiros sem ação do usuário, exceto as listadas no ADR-0005; verificável com captura de tráfego no teste de privacidade |
| RF-PRV-02 | Modo privado | M | 2 | Janela privada usa sessão em memória; ao fechar, cookies, cache, histórico, permissões e downloads em andamento da sessão são descartados; abas privadas nunca entram em restauração de sessão |
| RF-PRV-03 | Bloqueio de cookies de terceiros | M | 2 | Por padrão, cookies de terceiros não são enviados nem gravados (ver D-09 sobre a técnica) |
| RF-PRV-04 | Proteção contra vazamento de IP via WebRTC | M | 1 | Política `disable_non_proxied_udp` por padrão; teste em página de WebRTC não revela IP local. Nos sites que o usuário liga pelo escudo, numa janela normal sem proxy, `default_public_interface_only` (UDP pela interface pública, IP local escondido); privada, Tor e proxy seguem estritos (FEAT-163) |
| RF-PRV-05 | User-Agent neutro | M | 1 | UA não contém "Electron" nem "Glove"; equivale ao UA do Chrome estável da mesma versão |
| RF-PRV-06 | HTTPS por padrão | M | 2 | Navegação tenta HTTPS primeiro; HTTP só com aviso e confirmação por site |
| RF-PRV-07 | Limpar dados de navegação | M | 3 | Usuário apaga histórico, cookies, cache e permissões por intervalo de tempo e por site |
| RF-PRV-08 | Desligar serviços do Chromium que contatam servidores | M | 1 | Verificador ortográfico não baixa dicionários de servidores externos sem consentimento; sem Safe Browsing do Google; sem pré-busca de DNS para links (ver ADR-0005) |
| RF-PRV-09 | Remoção de parâmetros de rastreamento em URLs | S | 3 | `utm_*`, `fbclid`, `gclid` e similares removidos na navegação |
| RF-PRV-10 | Proteção de IP via proxy/Tor | C | 5 | Ver ADR-0006; inicialmente proxy SOCKS/HTTP configurável por janela |
| RF-PRV-11 | Resistência a fingerprinting | C | 5 | D-11 = A (básico): FEAT-034 |
| RF-PRV-12 | DNS sobre HTTPS opcional | C | 5 | Padrão: DNS do sistema, sem DoH e sem terceiro novo; o usuário pode escolher Quad9, Mullvad, Cloudflare ou um servidor próprio, e aí só DoH: FEAT-040 |
| RF-PRV-13 | Referer entre sites só com a origem | S | 5 | Requisição para outro site leva no cabeçalho Referer só a origem (`https://site/`), mesmo que a página peça o endereço completo; no mesmo site nada muda: FEAT-043 |
| RF-PRV-14 | Limpar ao sair | S | 7 | Opção desligada por padrão: ao fechar, apaga cookies, dados dos sites e cache das janelas normais, menos os sites que o usuário mantiver; histórico e favoritos ficam (D-20 = B): FEAT-046 |
| RF-PRV-15 | O usuário vê o que o navegador enviou | S | 8 | Página interna lista, ao vivo e só em memória, cada pedido que o próprio Glove fez (listas, atualização, Tor), com o motivo da tabela do ADR-0005; pedido fora da tabela aparece em destaque (FEAT-051) |
| RF-PRV-16 | Cortar a rede de uma aba | S | 8 | Interruptor no painel de proteção e Ctrl+Shift+X: a página fica aberta, mas nenhum pedido novo sai dela, ela não navega nem abre pop-up sozinha; a barra avisa "Rede cortada" e navegar pelo Glove devolve a rede (FEAT-054) |
| RF-PRV-17 | Escudo de formulário | S | 8 | Enquanto o usuário não envia, um pedido da página a outro site que leve a senha ou o e-mail digitado (texto, URL, base64, MD5, SHA-1, SHA-256) é cancelado e o painel de proteção diz para onde ia; o que foi digitado fica só na memória (FEAT-055) |
| RF-PRV-18 | Quem te segue | S | 8 | O painel de proteção mostra o recibo da página (domínios barrados e contagens); uma página interna lista os domínios barrados que apareceram em mais sites nos últimos 7 dias; só janelas normais gravam, só domínios, apagados com o histórico e depois de 30 dias (FEAT-056) |
| RF-PRV-19 | Detector de fingerprinting que aprende | S | 8 | Um script de outro site que usa duas técnicas de fingerprinting (canvas com texto, nome da placa de vídeo, áudio fora do alto-falante, varredura de fontes) é avisado no painel e o domínio passa a ser bloqueado como terceiro; captchas e pagamentos nunca entram; a lista fica nas configurações com desfazer; janelas privadas não gravam (FEAT-057) |
| RF-PRV-20 | Links de fora em quarentena | S | 8 | Links http(s) de outros aplicativos chegam ao Glove (uma instância por perfil) e, por padrão, abrem numa janela privada com o aviso "Link de outro app"; um clique leva a página para uma janela normal; a opção fica em Privacidade; o instalador registra o Glove como navegador sem virar o padrão (FEAT-058) |
| RF-PRV-21 | Modo cofre por site | S | 8 | O usuário põe o site em cofre pelo painel; a página dele não fala com outro site, a janela fica fora das capturas de tela enquanto ela é a aba ativa (Windows e macOS) e nada dela vai para o histórico nem para a cópia da aba suspensa; o aviso "Cofre" tira o site do cofre (FEAT-060) |
| RF-PRV-22 | Modo tela compartilhada | S | 8 | Um botão e Alt+Shift+P ligam, em todas as janelas, o modo que esconde as outras abas, as sugestões da barra, o histórico, os favoritos, as páginas internas e os downloads; só na memória (FEAT-061) |
| RF-PRV-23 | Sinal "não venda meus dados" (Global Privacy Control) | S | 13 | Todo pedido leva `Sec-GPC: 1` e a página lê `navigator.globalPrivacyControl === true`, também nas janelas privada e Tor (FEAT-076) |
| RF-PRV-24 | Pular redirecionamentos de rastreio | S | 17 | Links por `google.*/url`, `l.facebook.com/l.php`, `l.instagram.com`, `out.reddit.com`, `youtube.com/redirect` e `steamcommunity.com/linkfilter` vão direto ao destino http(s), sem os parâmetros de rastreio; vale com a proteção do site, como o RF-PRV-09 (FEAT-092) |
| RF-PRV-25 | JavaScript por site | S | 17 | No painel de proteção, desligar o JavaScript do site: nenhum script sai e o HTML ganha `script-src 'none'`; aviso "JS desligado" liga de novo; lista nas configurações, só muda na janela normal (FEAT-093) |
| RF-PRV-26 | Aviso de endereço disfarçado | S | 18 | Domínio que mistura latino com cirílico ou grego, ou todo em cirílico ou grego feito só de letras gêmeas das latinas num topo latino, troca o cadeado da barra pelo aviso "Disfarçado", que diz qual domínio ele imita; nomes internacionais comuns não avisam e aparecem em Unicode na barra; o que pode enganar fica em Punycode; as sugestões da barra que levam a um domínio disfarçado mostram o mesmo aviso (FEAT-100) |
| RF-PRV-27 | Sem avisos para outros sites | S | 19 | `<a ping>` desligado em todo site; beacon (`sendBeacon`), `ping` e relatório de CSP ou da Reporting API para outro site que não o da página são cancelados e contam como rastreador barrado; os do próprio site passam; na exceção por site, tudo passa (FEAT-104) |
| RF-PRV-28 | Faxina de sites esquecidos | S | 19 | Uma vez por dia, cookies, dados e cache de site sem visita há mais do prazo (7, 30, 90 dias ou nunca; padrão 90) saem; ficam mantidos, cofre, favoritos e abas abertas; só domínio e dia são guardados (FEAT-108) |
| RF-PRV-29 | Sem APIs de anúncio do Chromium | S | 20 | Topics, Protected Audience (`joinAdInterestGroup`, `runAdAuction`) e `<fencedframe>` não existem em página nenhuma; o FedCM fica, porque logins usam (FEAT-113) |
| RF-PRV-30 | `window.name` por site | S | 20 | Quando o documento principal da aba é de outro site que o anterior, a página encontra `window.name` vazio antes dos próprios scripts, pela barra ou por link; no mesmo site, o nome fica (FEAT-114) |
| RF-PRV-31 | Faxina tira permissões esquecidas | S | 20 | O site faxinado (RF-PRV-28) perde também as decisões de permissão lembradas e pergunta de novo na próxima visita; o site só com decisão lembrada começa a contar no dia da faxina (FEAT-115) |
| RF-PRV-32 | Tor: nova identidade e `.onion` | S | 20 | Na janela Tor, "Nova identidade" troca a janela por uma vazia e reinicia o tor com circuitos novos; página HTTPS com `Onion-Location` válido mostra ".onion disponível" na barra (FEAT-116) |
| RF-PRV-33 | Abrir link na janela Tor | S | 18 | O menu do botão direito de um link http(s) nas janelas normal e privada oferece "Abrir link na janela Tor": vira uma aba nova na janela Tor mais nova, ou abre uma janela Tor já indo para o link; só o endereço vai, sem cookies nem `Referer` da origem (FEAT-138) |
| RF-PRV-34 | Menu do link nos favoritos e no histórico | S | 18 | Clique direito (ou tecla de menu) num favorito ou numa entrada do histórico oferece abrir em nova aba, em janela privada (só na normal), na janela Tor (normal e privada) e copiar o endereço sem rastreio (FEAT-141) |

### PRM — Permissões

| ID | Requisito | Prior. | Fase | Critérios de aceite |
|---|---|---|---|---|
| RF-PRM-01 | Perguntar antes de conceder permissão sensível | M | 2 | Câmera, microfone, localização, notificações, área de transferência, MIDI, USB/HID/Serial abrem diálogo do Glove associado ao domínio; padrão é negar se o usuário ignorar |
| RF-PRM-02 | Lembrar ou não a decisão | M | 2 | "Permitir uma vez", "Sempre neste site", "Bloquear"; no modo privado nada é lembrado |
| RF-PRM-03 | Revisar e revogar permissões | M | 3 | Página de configurações lista permissões por site; revogar tem efeito imediato |
| RF-PRM-04 | Indicador de uso ativo | M | 2 | Ícone na barra quando câmera/microfone estão em uso na aba |
| RF-PRM-05 | Diário de permissões | C | 8 | As configurações listam, dos últimos 30 dias, quando cada site usou cada permissão, com início, fim e duração; nada das janelas privadas e do Tor; sai com o histórico (FEAT-062) |
| RF-PRM-06 | Mouse e teclas presos para jogos | S | 22 | `pointerLock` e `keyboardLock` liberados sem pergunta, também em iframe; o Chromium exige gesto, Esc solta o mouse e sai da tela cheia (FEAT-149) |
| RF-PRM-07 | Compartilhar a tela e janelas | S | 22 | `getDisplayMedia` do documento principal abre o diálogo do Glove com as telas e janelas (miniaturas lidas só com ele aberto); sempre pergunta, nunca lembra; iframe e janela Tor são negados; som do computador só no Windows e só marcado; a captura acende o ícone da aba, entra no diário, impede a aba de congelar e liga o modo tela compartilhada (FEAT-160) |

### RES — Recursos

| ID | Requisito | Prior. | Fase | Critérios de aceite |
|---|---|---|---|---|
| RF-RES-01 | Suspensão de abas inativas | M | 2 | Aba em segundo plano há mais que o limite do perfil tem o `webContents` destruído e preserva URL, título e favicon; ao voltar, recarrega |
| RF-RES-02 | Exceções à suspensão | M | 2 | Abas tocando áudio, com formulário editado, fixadas ou em chamada nunca são suspensas automaticamente |
| RF-RES-03 | Perfis de recursos | M | 2 | "Economia", "Equilíbrio" (padrão) e "Desempenho" mudam tempo de suspensão e limites de segundo plano |
| RF-RES-04 | Limitar atividade em segundo plano | S | 3 | Abas em segundo plano têm timers limitados (`backgroundThrottling`) |
| RF-RES-05 | Gerenciador de tarefas | C | 4 | Lista abas com memória e CPU aproximadas; permite suspender ou fechar |
| RF-RES-06 | Encerrar sem processos residentes | M | 1 | Fechar a última janela encerra o app; nenhum serviço fica rodando (exceto se o usuário ativar algo que exija) |
| RF-RES-07 | Suspensão sob pressão de memória | S | 7 | Com pouca RAM livre no sistema, a aba de fundo mais antiga é suspensa, uma por vez, em qualquer perfil e com as exceções do RF-RES-02 (FEAT-045) |
| RF-RES-08 | Ler a aba suspensa sem recarregar | S | 8 | Ao suspender, o Glove guarda na memória o título e o texto da página; abrir a aba mostra esse texto sem criar processo; a página só recarrega quando o usuário pede (FEAT-052) |
| RF-RES-09 | Orçamento de CPU por site | S | 8 | Uma aba acima do limite do perfil (Economia 30%, Equilíbrio 60% de um núcleo) por 30 s fica 4× mais lenta e a barra avisa; um clique libera o site para sempre; nada é medido sem página aberta ou no perfil Desempenho (FEAT-053); a aba da frente da janela com o foco, em tela cheia, com o mouse preso ou num site do controle virtual, não é freada (FEAT-159) |
| RF-RES-10 | Dieta de página | S | 8 | No perfil Economia, a página que passa de 3 MB deixa de baixar vídeo, áudio e fontes da web até trocar de documento; a barra conta os itens parados e um clique libera o site até fechar o Glove; nos outros perfis nada é ouvido (FEAT-059) |
| RF-RES-11 | Um processo por site | M | 9 | Abas do mesmo site, na mesma sessão, dividem um processo de página; sites diferentes e as janelas privada e Tor nunca dividem (FEAT-064) |
| RF-RES-12 | Som só depois de um gesto na página | S | 13 | Vídeo, áudio e `AudioContext` com som não começam sozinhos ao abrir a página; começam depois de um clique ou tecla nela. Sem som, tocam como no Chrome (FEAT-078) |
| RF-RES-13 | Economia na bateria | S | 13 | Opção ligada por padrão: fora da tomada, o perfil Equilíbrio usa as regras do Economia (suspensão, CPU e dieta) e volta ao ligar na tomada, pelos eventos do sistema; Economia e Desempenho não mudam (FEAT-080) |
| RF-RES-14 | Modo leitura que libera a página | S | 17 | Botão e Ctrl+Alt+R mostram só o texto do artigo e suspendem a página; sem artigo, avisa e não mexe; "Ver a página original" recarrega (FEAT-086) |
| RF-RES-15 | Congelar as abas de fundo | M | 17 | Depois de 1 min (Economia) ou 5 min (Equilíbrio) no fundo, a página para de rodar e volta na hora ao ser aberta, sem recarregar; as exceções da suspensão valem, e a página com notificações também fica de fora; nunca no Desempenho (FEAT-095) |
| RF-RES-16 | Abas de fundo sob demanda | M | 19 | A aba aberta em segundo plano (menu do botão direito, Ctrl+clique, clique do meio) mostra o nome do site e só carrega a página quando o usuário vai para ela; no perfil Desempenho, carrega na hora (FEAT-102) |
| RF-RES-17 | Janela escondida congela as abas | M | 19 | Minimizar, esconder a janela ou bloquear a tela congela todas as abas dela, inclusive a ativa, com as exceções do RF-RES-15; voltar descongela só as congeladas por isso; nunca no Desempenho (FEAT-103) |
| RF-RES-18 | Menos animações | S | 19 | Chave em Aparência, desligada por padrão; ligada, depois de reiniciar, todo site recebe `prefers-reduced-motion: reduce` e GIFs animados tocam uma vez; aviso de reiniciar ao mudar (FEAT-107) |
| RF-RES-19 | Dica da aba com memória | S | 20 | Meio segundo com o mouse ou o foco numa aba mostra título inteiro, site e a memória do processo dela ("em K abas" quando dividido) lida uma vez; "Suspender" na dica e no menu da aba; a suspensa diz que não gasta memória (FEAT-118) |
| RF-RES-20 | Guardar as abas da janela | S | 20 | Ctrl+Shift+G ou o menu da aba guarda as abas da janela (menos fixadas) num grupo e fecha todas; a página "Abas guardadas" abre uma, todas ou apaga; abrir põe a aba esperando com o título guardado; a janela privada não guarda (FEAT-120) |
| RF-RES-21 | Incorporados só ao clicar | M | 20 | Vídeo, post, mapa ou comentários de YouTube, Vimeo, TikTok, X, Instagram, Facebook, Google Maps e Disqus dentro de outra página não carregam: um retângulo do mesmo tamanho com "Carregar vídeo do YouTube" carrega só aquele; vale onde a proteção vale (FEAT-121) |
| RF-RES-22 | Vídeo pela placa de vídeo | M | 20 | Fora do perfil Desempenho, as famílias de vídeo (AV1, VP9, H.264) que o computador decodificaria no processador "não tocam" para a página quando outra vai para a placa; o site escolhe essa outra (FEAT-122) |
| RF-RES-23 | Guardar sozinho as abas paradas | C | 20 | Opção em "Ao abrir" (Nunca, padrão · 7 dias · 30 dias): com "Reabrir as abas" ligado, as abas restauradas que não foram para a frente nesse prazo vão para "Abas guardadas" em vez de voltar para a barra; a da frente e as fixadas sempre voltam; conferido só ao abrir, sem relógio residente (FEAT-135) |
| RF-RES-24 | Prioridade baixa com o Glove fora da frente | S | 22 | No Windows, com outro programa na frente, os processos das páginas ficam "abaixo do normal" e voltam ao normal com o Glove na frente; aba com som ou em chamada fica normal; nada no Desempenho (FEAT-150) |
| RF-RES-25 | Modo jogo | S | 22 | Botão e Alt+Shift+G, em todas as janelas e só na memória: congela na hora as abas de fundo (exceções do RF-RES-02 e notificações), aplica as regras do Economia em qualquer perfil, pausa os downloads em andamento e continua ao desligar, adia as checagens de atualização e das listas; o botão diz "Jogando" (FEAT-151) |

### DAT — Dados do usuário

| ID | Requisito | Prior. | Fase | Critérios de aceite |
|---|---|---|---|---|
| RF-DAT-01 | Histórico local pesquisável | M | 3 | Visitas gravadas localmente (nunca no modo privado), busca por título/URL, exclusão individual |
| RF-DAT-02 | Favoritos | M | 3 | Adicionar (Ctrl+D), editar, pastas, importar/exportar HTML no formato padrão |
| RF-DAT-03 | Gerenciador de downloads | M | 3 | Pergunta onde salvar (configurável), mostra progresso, pausa/cancela, abre a pasta |
| RF-DAT-04 | Sugestões na barra de endereço | S | 3 | Sugestões vêm só do histórico e favoritos locais; sugestões do buscador são opcionais e desligadas por padrão |
| RF-DAT-05 | Configurações | M | 2 | Página interna `glove://settings` (ou equivalente) para buscador, perfil de recursos, privacidade, bloqueador e permissões |
| RF-DAT-06 | Importar dados de outro navegador | C | 5 | Favoritos via HTML; demais itens fora do escopo inicial |
| RF-DAT-07 | "Ir para a aba" nas sugestões | S | 17 | Até 2 abas desta janela com o texto no endereço ou título aparecem primeiro; escolher vai para a aba em vez de abrir outra (FEAT-088) |
| RF-DAT-08 | "Mais visitados" na nova guia | S | 17 | Até 8 sites com mais visitas nos últimos 30 dias, do histórico local, com "tirar daqui"; sem histórico, os atalhos fixos; nunca nas janelas privada e Tor (FEAT-096) |
| RF-DAT-09 | Aviso de download disfarçado | S | 19 | Programa com extensão de documento antes (`fatura.pdf.exe`), nome com caractere que inverte a direção do texto ou programa vindo por HTTP pausa o download e pergunta, com o nome real; "Cancelar" é o padrão; o caractere de direção sai do nome salvo (FEAT-105) |
| RF-DAT-10 | Backup cifrado | S | 19 | Exportar e importar favoritos, preferências e regras pessoais num arquivo `.glove` cifrado com senha (scrypt + AES-256-GCM); senha errada não muda nada; restaurar põe os favoritos numa pasta "Do backup" sem apagar os existentes; histórico e cookies ficam de fora (FEAT-111, ADR-0020) |
| RF-DAT-11 | Pasta de sincronização | S | 19 | O usuário escolhe uma pasta que ele já sincroniza; o Glove grava nela o backup cifrado ao abrir e ao ganhar ou perder foco, e junta os favoritos item por item (o que um lado apaga sai do outro); configurações e regras vão inteiras; a chave fica no cofre de senhas do sistema; sem servidor nem conta (FEAT-112, ADR-0020) |
| RF-DAT-12 | Baixar de novo | S | 16 | O download cancelado ou que falhou sem como continuar ganha "Baixar de novo" na lista: baixa o mesmo endereço (só http/https) pela sessão da janela, passando pelos avisos e bloqueios de sempre, e toma o lugar da linha velha; o foco do teclado vai para o download novo (FEAT-155) |
| RF-DAT-13 | Histórico de um site | S | 18 | Cada página web do histórico tem "Mostrar só o histórico de *site*" (domínio registrável, com subdomínios; a busca vale dentro dele) e, com o filtro, "Apagar o histórico de *site*" com confirmação, pelo mesmo caminho do "Limpar dados" por site (FEAT-156) |
| RF-DAT-14 | Busca nos favoritos | S | 16 | Campo na página de favoritos acha favoritos e pastas de todas as pastas pelo nome ou endereço (sem caixa nem acento, todas as palavras); cada achado diz a pasta onde mora e pode ser aberto, movido, renomeado ou apagado ali; Esc limpa a busca; até 200 achados (FEAT-157) |
| RF-DAT-15 | Barra de favoritos | S | 16 | Faixa de 32 px abaixo da barra de endereço com os itens da raiz dos favoritos, desligada por padrão (Ctrl+Shift+B ou Configurações › Aparência, vale em todas as janelas na hora); favorito abre na aba ativa, clique do meio ou Ctrl+clique em nova aba, botão direito mostra o menu do link; pasta e "Todos os favoritos" abrem um menu nativo (até 500 itens e 8 níveis); a barra só relê a lista quando os favoritos mudam; com a tela compartilhada fica sem os nomes (FEAT-162) |

### UPD — Atualização e distribuição

| ID | Requisito | Prior. | Fase | Critérios de aceite |
|---|---|---|---|---|
| RF-UPD-01 | Instaladores para as plataformas-alvo | M | 4 | Ver D-03; artefatos gerados pela CI |
| RF-UPD-02 | Assinatura de código | M | 4 | Binários assinados; verificação de assinatura antes de aplicar atualização |
| RF-UPD-03 | Verificação de atualização sem identificar o usuário | M | 4 | Requisição sem ID de instalação, sem cookies; apenas versão e plataforma; desativável (ver D-10) |

---

## Requisitos não funcionais

### RNF-SEG — Segurança

| ID | Requisito | Critério de verificação |
|---|---|---|
| RNF-SEG-01 | Todo conteúdo web roda com `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `webSecurity: true` | Teste automatizado inspeciona `webPreferences` de toda `WebContentsView` criada (`tests/e2e/hostile-page.spec.ts`, FEAT-066) |
| RNF-SEG-02 | Conteúdo web nunca tem preload com acesso privilegiado | Abas web só recebem os scripts do mundo isolado (cosmético do bloqueador, escudo de formulário e detector de fingerprinting), sem `contextBridge`. Cada um só manda mensagens para canais próprios, que conferem a forma e o tamanho do que chega e o quadro principal; nenhum alcança o IPC da UI (ADR-0013, item 20) |
| RNF-SEG-03 | IPC autentica o remetente e valida a entrada | Toda rota IPC rejeita remetente que não seja a UI do navegador e payload fora do esquema; testes cobrem payload inválido |
| RNF-SEG-04 | CSP estrita na UI do navegador | Sem `unsafe-inline` em `script-src` no build de produção |
| RNF-SEG-05 | Esquemas e navegação restritos | Apenas `http`, `https` e o esquema interno do Glove; protocolos externos (`mailto:`, `magnet:`) pedem confirmação |
| RNF-SEG-06 | Electron Fuses endurecidos | `RunAsNode`, `EnableNodeCliInspectArguments`, `EnableNodeOptionsEnvironmentVariable` desligados; `EnableEmbeddedAsarIntegrityValidation` e `OnlyLoadAppFromAsar` ligados |
| RNF-SEG-07 | Política de atualização do Electron | Atualizar para a versão estável que corrige CVE do Chromium em até 7 dias após o lançamento (ver D-04) |
| RNF-SEG-08 | Dados sensíveis locais protegidos | Dados que exigirem proteção usam `safeStorage`; arquivos gravados de forma atômica e com permissões restritas. No Linux, o Chromium cria a pasta do perfil com `0700` (medido em 2026-11-27): os arquivos do Glove (`0644`, pela umask) ficam fora do alcance de outros usuários por ela |
| RNF-SEG-09 | Checklist de segurança do Electron | Todos os itens do checklist oficial atendidos ou justificados em ADR |

### RNF-PERF — Desempenho e recursos

| ID | Requisito | Critério de verificação |
|---|---|---|
| RNF-PERF-01 | Metas de memória e inicialização | Ver tabela em `00-visao.md`; benchmark automatizado roda na CI e falha com regressão > 10% |
| RNF-PERF-02 | UI do navegador leve | Bundle do renderer ≤ 300 KB gzip; sem animações contínuas; nenhum re-render global a cada evento de aba |
| RNF-PERF-03 | Inicialização do bloqueador não bloqueia a UI | Janela aparece antes de os filtros carregarem; a primeira navegação aguarda o bloqueador por no máximo um tempo limite documentado |

### RNF-QUA — Qualidade de código (Definição de Pronto)

Uma tarefa só está pronta quando:

1. `lint`, `typecheck` e testes relevantes passam na CI.
2. Não há acoplamento direto entre React, IPC, navegação e mecanismos privilegiados (ver camadas em `02-arquitetura.md`).
3. Regras complexas estão em módulos pequenos com testes unitários.
4. Novas dependências foram avaliadas (manutenção, licença, tamanho, segurança) e registradas no PR; dependências relevantes têm ADR.
5. Documentação, specs e ADRs afetados foram atualizados.
6. Não há regressão comprovada de memória, CPU, segurança ou privacidade sem decisão documentada.
7. Não há `any` sem justificativa, exceção silenciosa nem log com dados sensíveis (URLs completas de navegação não vão para logs).

### RNF-A11Y — Acessibilidade

| ID | Requisito | Critério de verificação |
|---|---|---|
| RNF-A11Y-01 | Tudo operável por teclado | Todos os controles da UI alcançáveis por Tab com foco visível; atalhos documentados |
| RNF-A11Y-02 | Leitores de tela | Controles com nome acessível; abas usam `role="tab"` com estado |
| RNF-A11Y-03 | Contraste e movimento | Contraste AA; respeita `prefers-reduced-motion` |
| RNF-A11Y-04 | Alvos de clique | Todo controle clicável da UI tem pelo menos 24 × 24 px (WCAG 2.5.8); ícones de controle com contraste ≥ 3:1 (WCAG 1.4.11) |
| RNF-A11Y-05 | Alto contraste do sistema | No modo de cores forçadas (alto contraste do Windows, `forced-colors: active`), todo estado que só se distinguia pelo fundo (interruptor, opção escolhida, aba e item atuais, opção escolhida pelo teclado) usa as cores do sistema e continua visível |

### RNF-I18N — Idioma

| ID | Requisito | Critério de verificação |
|---|---|---|
| RNF-I18N-01 | Textos da UI externalizados | Nenhum texto visível hardcoded em componente; pt-BR como idioma inicial, inglês como segundo (ver D-15) |
