# Ideias inéditas para o Glove

**Status:** Proposto · **Última revisão:** 2026-11-26

Lista de melhorias que, até onde a pesquisa alcançou, **nenhum navegador entrega pronto** hoje. Nada aqui está implementado nem aprovado: cada ideia escolhida vira uma spec (`docs/spec/features/NNN-nome.md`) e segue o [WORKFLOW](WORKFLOW.md).

## Como a lista foi feita

1. Tirei tudo que o Glove já tem (TODO.md até a Fase 7): bloqueador com contador e exceções, cookies de terceiros, janela privada, proxy e Tor por janela, DoH, fingerprinting básico, Referer só com a origem, parâmetros de rastreio, suspensão de abas com perfis e pressão de memória, limpar ao sair, recuperação de aba travada, gerenciador de tarefas, permissões.
2. Tirei o que Brave, Firefox, Safari, Edge, Opera, Vivaldi, Arc, Tor Browser e Mullvad Browser já fazem. Alguns exemplos que ficaram de fora por isso: Shields e "Forgetful Browsing" (Brave), Total Cookie Protection e VPN embutida (Firefox), abas dormindo e modo de eficiência (Edge), limitador global de RAM/CPU e Paste Protect contra sequestro da área de transferência (Opera GX/Opera), Privacy Dashboard (Vivaldi), arquivar abas sozinho (Arc), circuito por site e "nova identidade" (Tor Browser), títulos de janela genéricos (Mullvad 16).
3. Fiquei só com ideias que respeitam os pilares: **sem telemetria e sem servidor nosso**, **custo de RAM/CPU zero quando desligado e baixo quando ligado**, e **nenhuma troca de isolamento por economia**. IA está fora de escopo (TODO.md) e não entrou.

Cada ideia tem: o que é, por que é inédita, impacto, custo de recursos e esforço (P = poucos dias, M = uma a duas semanas, G = mais que isso ou exige pesquisa).

## Resumo e ordem sugerida

| # | Ideia | Pilar principal | Impacto | Esforço |
|---|---|---|---|---|
| 1 | Painel "O que o Glove enviou" | Privacidade (confiança) | Alto | P |
| 2 | Aba fóssil: suspensa, mas legível | Recursos | Alto | M |
| 3 | Orçamento de CPU por site | Recursos | Alto | M |
| 4 | Cortar a rede da aba | Privacidade | Médio | P |
| 5 | Escudo de formulário | Privacidade | Alto | G |
| 6 | "Quem te segue" | Privacidade (transparência) | Médio | P |
| 7 | Detector de fingerprinting que aprende sozinho | Privacidade | Alto | G |
| 8 | Links de fora em quarentena | Privacidade | Médio | P |
| 9 | Dieta de página (orçamento de peso) | Recursos | Médio | M |
| 10 | Modo cofre por site | Segurança | Médio | M |
| 11 | Modo tela compartilhada | Privacidade | Médio | P |
| 12 | Diário de permissões | Segurança | Baixo | P |

Sugestão: começar por 1, 2 e 3. A 1 é barata e prova o maior argumento do Glove (zero telemetria) de um jeito que ninguém faz; a 2 e a 3 atacam a prioridade número um (leveza) com algo visível.

---

## 1. Painel "O que o Glove enviou"

**O que é.** Uma página interna (`glove://conexoes`) que lista, em tempo real, toda requisição que **o próprio navegador** fez, separada das requisições das páginas: atualização de listas de filtros, verificação de atualização, download do Tor, DoH. Cada linha mostra destino, horário, motivo e o item do ADR-0005 que a autoriza. Se aparecer qualquer requisição fora da lista do ADR-0005, ela é marcada em vermelho.

**Por que é inédita.** Todo navegador de privacidade promete "sem telemetria", mas nenhum mostra ao usuário o tráfego do próprio navegador para ele conferir. Hoje isso só se verifica com Wireshark. O Glove já tem a base: o ADR-0005 lista as requisições permitidas e o FEAT-039 testa isso na CI.

**Impacto.** Transforma a promessa em algo verificável por qualquer pessoa. É o diferencial mais fácil de explicar.

**Custo de recursos.** Um buffer circular pequeno (ex.: últimas 200 entradas) só para as poucas requisições do navegador, que são raras. Nada é gravado em disco por padrão.

**Esforço.** P. As requisições do navegador já passam por poucos pontos (filtros, updater, tor, DoH).

## 2. Aba fóssil: suspensa, mas legível

**O que é.** Ao suspender uma aba, o Glove guarda uma imagem leve da área visível (WebP comprimido, via `capturePage`) e o texto principal da página. Ao voltar a uma aba suspensa, o usuário vê na hora a "fóssil": consegue ler, rolar o texto e copiar, sem processo de renderização. A página real só é recarregada quando ele clica, digita ou pede.

**Por que é inédita.** Chrome, Edge, Firefox e Arc descartam a aba e recarregam tudo ao voltar, ou mostram uma tela vazia. Ninguém oferece leitura sem recarregar. Para quem só volta para reler algo, o recarregamento (rede, CPU, rastreadores de novo) nunca acontece.

**Impacto.** Permite suspender muito mais cedo sem irritar o usuário, que é justamente o que reduz RAM. Também corta requisições: recarregar é voltar a falar com rastreadores.

**Custo de recursos.** Alguns KB a poucas centenas de KB por aba, em disco (no modo privado, só em memória e apagado ao fechar). A captura acontece uma vez, no momento da suspensão. Nenhum processo fica vivo.

**Esforço.** M. Pontos de atenção: não capturar abas com dados sensíveis abertos (formulário de senha, modo cofre da ideia 10); a fóssil herda as regras de limpeza de dados.

> Implementado no FEAT-052 só com o texto: o Chromium não desenha uma aba fora da janela, então não há foto para capturar na hora de suspender. A cópia fica na memória, não em disco.

## 3. Orçamento de CPU por site

**O que é.** Cada site recebe um orçamento de CPU (ex.: "no máximo 15% de um núcleo em média por minuto", ajustado pelo perfil Economia/Equilíbrio/Desempenho). Se um site em **primeiro plano** passa do limite por muito tempo (minerador, anúncio pesado, script em loop), o Glove reduz a velocidade dele (CDP `Emulation.setCPUThrottlingRate`) e mostra um aviso honesto: "este site está usando muita CPU; deixei mais lento. Liberar?". O usuário pode liberar para sempre por site.

**Por que é inédita.** O Chrome só limita abas em segundo plano; o Opera GX tem um limite global para o navegador inteiro, não por site, e não explica qual site é o culpado. Nenhum navegador põe o freio no site que está abusando e conta isso ao usuário.

**Impacto.** Ataca direto o pilar de leveza, protege bateria e notebooks fracos, e funciona como defesa contra mineração escondida.

**Custo de recursos.** Usa as métricas que o gerenciador de tarefas (FEAT-031) já lê. A leitura deve ser rara (ex.: a cada 10 s, só com o app em foco) e parar quando nada passa do limite, no mesmo espírito do FEAT-041.

**Esforço.** M. Precisa de testes com páginas que fazem loop de CPU e de cuidado para não frear jogos e editores que o usuário liberou.

## 4. Cortar a rede da aba

**O que é.** Um botão (e atalho) "Cortar rede desta aba": a página continua aberta e utilizável, mas nenhuma requisição nova sai dela. Serve para ler um artigo, preencher uma calculadora ou ver um documento sem que a página continue mandando eventos para analytics enquanto você lê.

**Por que é inédita.** Existe só nas ferramentas de desenvolvedor ("offline" do DevTools), escondido e por aba de DevTools. Nenhum navegador oferece isso como recurso de privacidade para o usuário comum.

**Impacto.** Privacidade forte e simples de entender. Também economiza dados e CPU, porque a página para de buscar anúncios rotativos e vídeos.

**Custo de recursos.** Zero: é uma regra a mais no `webRequest` que o bloqueador já usa, filtrando pelo `webContents` da aba.

**Esforço.** P.

## 5. Escudo de formulário

**O que é.** Scripts de terceiros (analytics, "session replay") muitas vezes leem o e-mail e até a senha digitados **antes** de você enviar o formulário. O estudo Leaky Forms (USENIX Security 2022) achou isso em milhares dos sites mais acessados. O Glove impede que scripts de terceiros leiam o valor de campos de e-mail, senha e cartão (os valores aparecem vazios para eles) e mostra no painel de proteção quando um script tentou.

**Por que é inédita.** Os bloqueadores dependem de listas: se o domínio do script não está na lista, o vazamento acontece. Nenhum navegador protege o próprio campo do formulário contra leitura por script de terceiros.

**Impacto.** Alto: protege exatamente os dados mais valiosos (e-mail é o identificador que liga você entre sites).

**Custo de recursos.** Um script pequeno injetado no mundo isolado (preload da aba) com verificação só nos campos sensíveis. Precisa de benchmark para garantir que não pesa na digitação.

**Esforço.** G. Exige pesquisa: identificar a origem do script que lê o campo sem quebrar o próprio site, e testar em sites reais de login.

**Decisão da pesquisa (FEAT-055).** Barrar a *leitura* quebraria o login de sites que servem o próprio código de outro domínio (ex.: twitter.com e twimg.com). O Glove barra o *envio*: um pedido a outro site que leva o que foi digitado (texto, URL, base64, MD5, SHA-1 ou SHA-256) antes de o usuário enviar é cancelado. É exatamente o vazamento que o Leaky Forms mediu.

## 6. "Quem te segue"

**O que é.** Uma página local que cruza os bloqueios que o Glove já registra e mostra quais empresas tentaram te acompanhar entre sites: "o rastreador X apareceu em 37 sites diferentes que você abriu nesta semana". Cada página também ganha um "recibo" no painel de proteção: com quem ela tentou falar e o que foi bloqueado.

**Por que é inédita.** O Lightbeam do Firefox fazia algo parecido, mas era extensão e foi descontinuado. Brave e Vivaldi mostram contagens, não o mapa de quem te segue entre sites.

**Impacto.** Educa o usuário e mostra o valor do bloqueador com dados dele mesmo, sem nenhum servidor.

**Custo de recursos.** Contadores agregados por domínio de rastreador no SQLite (ADR-0012), gravados em lote; nunca no modo privado. Sem guardar a lista completa de URLs visitadas.

**Esforço.** P. O FEAT-001 já conta os bloqueios por aba.

## 7. Detector de fingerprinting que aprende sozinho

**O que é.** O Glove observa, por script, chamadas típicas de fingerprinting (ler pixels de canvas logo depois de desenhar texto, criar áudio offline, medir dezenas de fontes, consultar muitas propriedades de `navigator` em sequência). Quando um script de terceiro passa de um limiar, o domínio dele entra numa lista local de bloqueio, que vale a partir da próxima página. O usuário vê e pode desfazer.

**Por que é inédita.** O Brave embaralha os valores (farbling) e o Safari/Firefox usam listas prontas. Nenhum navegador detecta o comportamento e passa a bloquear o domínio sozinho, de forma local e sem enviar nada.

**Impacto.** Pega rastreadores novos antes de entrarem nas listas públicas.

**Custo de recursos.** Contadores simples injetados nas APIs observadas; tem que ser medido com cuidado, porque instrumentar APIs no mundo principal da página custa e é arriscado. Pode começar só com canvas e áudio.

**Esforço.** G. Exige pesquisa de falsos positivos (gráficos, editores de imagem usam canvas legitimamente) e uma decisão sobre como injetar sem enfraquecer o isolamento.

## 8. Links de fora em quarentena

**O que é.** Links abertos a partir de outro aplicativo (e-mail, chat, PDF) abrem numa aba descartável, numa partição própria em memória, sem acesso aos cookies das suas contas. Se o link for confiável, um clique "abrir normalmente" o leva para a sessão comum.

**Por que é inédita.** Links de e-mail são os mais rastreados e o caminho mais comum de phishing. Brave e Firefox têm modos temporários, mas o usuário precisa escolher. Nenhum navegador põe sozinho os links externos em quarentena.

**Impacto.** Corta o rastreio por link de e-mail (que liga o seu e-mail ao clique) e reduz o risco de phishing logado.

**Custo de recursos.** Uma partição em memória só enquanto a aba existir, reaproveitando a janela privada (FEAT-004).

**Esforço.** P. Desligado ou ligado por padrão vira uma decisão (D-*).

**Decisão (FEAT-058).** Ligada por padrão, com a opção em Privacidade. O Glove passou a ter uma instância por perfil, que recebe os links de outros aplicativos, e o instalador o registra como navegador.

## 9. Dieta de página

**O que é.** O usuário define um orçamento de peso por página (ex.: 3 MB). Quando a página passa disso, o Glove para de carregar o que é pesado e não essencial: vídeos que tocam sozinhos, fontes da web, imagens fora da tela, e mostra "economizei 12 MB nesta página". Pode ser só no perfil Economia ou em redes móveis.

**Por que é inédita.** Os "modos de economia de dados" antigos (Opera Turbo, Chrome Lite) passavam o tráfego por servidores da empresa, o que é ruim para privacidade. Uma dieta 100% local, com orçamento escolhido pelo usuário, não existe.

**Impacto.** Menos RAM, CPU e dados por página. Bloquear fontes da web também reduz fingerprinting.

**Custo de recursos.** Contagem de bytes no `webRequest` já usado pelo bloqueador; nada residente.

**Esforço.** M. Precisa de regras claras do que é "não essencial" e de um jeito fácil de liberar a página.

**Decisão (FEAT-059).** Só no perfil Economia, com 3 MB por página. Param vídeo, áudio e fontes; imagens ficam. O aviso conta os pedidos parados, porque o tamanho de um pedido cancelado não é conhecido.

## 10. Modo cofre por site

**O que é.** Sites marcados como sensíveis (banco, saúde, governo) abrem num modo endurecido: nenhuma requisição a terceiros, janela protegida contra captura de tela por outros programas (`setContentProtection`), sem salvar histórico nem fóssil, sem sugestões na barra, e os dados do site apagados ao fechar a aba se o usuário quiser.

**Por que é inédita.** O Edge tem um modo de segurança que desliga o JIT, mas não junta isso com proteção contra captura de tela, zero terceiros e esquecimento. Nenhum navegador tem um "cofre" por site com tudo isso.

**Impacto.** Protege a navegação mais sensível contra malware que grava a tela e contra scripts de terceiros em páginas de banco.

**Custo de recursos.** Nenhum extra; em geral reduz carga, porque bloqueia terceiros. Desligar o JIT por site no Electron não é trivial (as flags do V8 são globais) e fica como pesquisa.

**Esforço.** M.

**Decisão (FEAT-060).** Zero terceiros (por domínio registrável), proteção contra captura enquanto a aba ativa é do cofre, sem histórico e sem cópia da aba suspensa. O JIT e o apagar ao fechar ficaram de fora.

## 11. Modo tela compartilhada

**O que é.** Quando o Glove percebe que você está compartilhando a tela (ou com um atalho), ele esconde o que pode te expor: sugestões da barra de endereço, histórico, favoritos, notificações e as outras abas. Ao terminar, tudo volta.

**Por que é inédita.** Navegadores escondem, no máximo, notificações. Ninguém protege a barra de endereço e as abas durante uma reunião, que é onde mais se vaza histórico por acidente.

**Impacto.** Médio, mas resolve um vexame comum e é fácil de mostrar.

**Custo de recursos.** Zero quando desligado; é só estado da interface.

**Esforço.** P. Detectar o compartilhamento de tela do sistema pode não ser possível em todas as plataformas; o atalho manual resolve o resto.

**Decisão (FEAT-061).** Manual, com botão e Alt+Shift+P, valendo em todas as janelas. O principal responde vazio às sugestões e ao histórico enquanto o modo está ligado.

## 12. Diário de permissões

**O que é.** Um registro local de **quando** cada site usou câmera, microfone, localização ou área de transferência, com duração: "meet.example usou o microfone ontem das 14h02 às 14h51". O FEAT-008 mostra o que está permitido; o diário mostra o que foi usado.

**Por que é inédita.** iOS e Android têm painéis assim para aplicativos; navegadores só mostram a permissão concedida, não o uso.

**Impacto.** Baixo no dia a dia, alto quando algo estranho aconteceu.

**Custo de recursos.** Um registro por uso, no SQLite; nunca no modo privado; apagado junto com os dados de navegação.

**Esforço.** P. O indicador de câmera/microfone (FEAT-013) já sabe quando o uso começa e termina.

**Decisão (FEAT-062).** Seção nas configurações, abaixo das permissões lembradas, com todas as permissões do RF-PRM-01 e 30 dias. O uso termina quando a aba troca de página ou fecha, o mesmo limite do FEAT-013.

---

## Próximo passo

O Matheus escolhe quais ideias seguem. Cada escolhida ganha um requisito novo em `spec/01-requisitos.md`, uma spec a partir do template e, se mudar arquitetura ou privacidade, um ADR. Ideias que exigem pesquisa (5, 7 e o JIT da 10) começam por um spike.

## Fontes

- [Leaky Forms: A Study of Email and Password Exfiltration Before Form Submission (USENIX Security 2022)](https://homes.esat.kuleuven.be/~asenol/leaky-forms)
- [Opera Paste Protect](https://blogs.opera.com/security/2026/07/how-opera-paste-protect-guards-against-clipboard-attacks/)
- [Mullvad Browser 16.0](https://alternativeto.net/news/2026/11/mullvad-browser-16-0-brings-generic-window-titles-quad9-dns-and-linux-on-arm-support/)
- [Vivaldi 7.7 e o Privacy Dashboard](https://vivaldi.com/blog/vivaldi-on-desktop-7-7/)
- [Firefox 149 com VPN embutida](https://www.gamingonlinux.com/2026/03/firefox-v149-is-getting-a-free-built-in-vpn-and-other-new-features/)
- [Brave Forgetful Browsing](https://betanews.com/article/brave-is-gaining-forgetful-browsing-to-dramatically-improve-online-privacy-protection)
- [Chromium: descarte e recarga de abas](https://chromium.org/chromium-os/chromiumos-design-docs/tab-discarding-and-reloading)
- [Chrome limita timers de abas em segundo plano](https://blog.chromium.org/2017/03/reducing-power-consumption-for.html)
