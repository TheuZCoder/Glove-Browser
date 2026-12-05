# Propostas da 3ª rodada: leveza, privacidade e funções novas

**Status:** Proposto · **Data:** 2026-11-29 · **Pedido:** "uma rodada nova de ideias, como sincronização local criptografada ou modo leitura" (Matheus)

Nada aqui está implementado. Cada item escolhido vira uma spec (`docs/spec/features/NNN-*.md`, com o próximo número livre na `develop` **na hora de abrir o PR**, porque as rotinas diárias também criam FEATs) e um PR para a `develop`, como sempre.

## Como a lista foi feita

1. Li a `develop` depois do PR #155: `TODO.md` até a Fase 18, `docs/IDEIAS-INEDITAS.md` (FEAT-051..062), `docs/PROPOSTAS-MELHORIAS.md` (FEAT-085..099), as specs até a FEAT-101 e `docs/benchmarks/README.md`.
2. Tirei o que já existe. O **modo leitura** citado no pedido já existe (FEAT-086, e ele ainda suspende a página). Também já existem: copiar endereço do link sem parâmetros de rastreio, WebRTC sem IP local, Bluetooth/USB/HID/serial negados, prefetch de DNS desligado, e o Glove não tem processo reserva (_spare renderer_) nem cache de voltar páginas (medido no benchmark).
3. Conferi cada lacuna no código (`grep` em `src/`) e na API do Electron 45.5 (`electron.d.ts`). Exemplos: nenhuma aba aberta em segundo plano espera para carregar (`tab-manager.ts`, `openInBackground` chama `load` na hora); nada ouve `minimize` nem `lock-screen`; não há `setImageAnimationPolicy`, `hyperlinkAuditingEnabled` nem filtro de `ping`/`cspReport`.
4. Cada item tem o custo de RAM e CPU, porque a leveza é a prioridade número um. "Estimado" é conta; o número de verdade sai da spec com o benchmark antes e depois, e o item é descartado se não ganhar (como o #151).

**Referências de custo (benchmark de 2026-11-27, Linux x64):** 1 aba 311 MB; cada página simples a mais custa ~13 MB; um site real pesado custa de 50 a 300 MB.

## Resumo

| # | Item | Tipo | RAM / CPU | Risco | Esforço |
|---|---|---|---|---|---|
| 1 | Abas abertas em segundo plano só carregam quando você olha | Leveza | **negativo**: −13 a −300 MB por aba ainda não vista | Baixo | P |
| 2 | Janela minimizada ou tela bloqueada congela tudo | Leveza (CPU) | CPU da janela escondida → ~0 | Baixo | P |
| 3 | Menos animações (GIF toca uma vez, sites pedem menos movimento) | Leveza (CPU) + acessibilidade | **negativo** na CPU, estimado | Baixo | P |
| 4 | Sem "pings" e relatórios para outros sites | Privacidade | 0; pedidos a menos | Baixo | P |
| 5 | Aviso de download disfarçado (`fatura.pdf.exe`) | Segurança | 0 | Baixo | P |
| 6 | Buscar nas abas abertas (Ctrl+Shift+A) | Interface | 0 em repouso | Baixo | P |
| 7 | Faxina automática de sites esquecidos | Privacidade + disco | 0 em repouso; 1 varredura por dia | Médio | M |
| 8 | Backup criptografado num arquivo, com pasta de sincronização opcional | Função | 0 em repouso | Médio (precisa de decisão) | M |
| 9 | Capturar a página (visível ou inteira) | Função | 0 em repouso | Baixo | P/M |
| 10 | Leitor de PDF embutido (spike) | Função | a medir | Médio | P (spike) |
| 11 | Interface em Preact em vez de React (spike medido) | Leveza | estimado −1 a −5 MB | Médio | M (spike) |
| 12 | Partida mais rápida: medir e adiar o que não precisa (spike) | Leveza | a medir | Baixo | P (spike) |

Esforço: P = um PR pequeno; M = um PR maior ou dois. Spike = medir antes; se não ganhar, vira só um registro no benchmark.

## Recomendação: começar por 1, 2 e 4

- **1 (abas em segundo plano sob demanda):** é o maior ganho de RAM da lista. Quem abre 5 notícias "para ler depois" hoje paga 5 páginas inteiras na hora.
- **2 (janela escondida congela):** reaproveita o congelamento do FEAT-095 e zera a CPU de uma janela que ninguém está vendo.
- **4 (sem pings):** privacidade de graça, um PR pequeno.

Depois, na ordem: 5, 6, 3, 7. O **8** precisa de uma decisão antes (ver o item). Os spikes 10 a 12 cabem nas rotinas diárias.

---

## 1. Abas abertas em segundo plano só carregam quando você olha

**O que é.** "Abrir link em segundo plano" (menu do botão direito, Ctrl+clique, clique do meio) cria a aba com o endereço e o título provisório (o texto do link ou o domínio), mas **não carrega a página** até o usuário ir para ela. É o mesmo estado da aba restaurada da sessão, que já espera (FEAT-017).

**Benefício.** RAM e CPU: cada aba não vista custa só uma entrada na lista, em vez de um processo com a página inteira. Também nenhum pedido sai para o site antes de o usuário querer.

**Custo.** Negativo: −13 MB (página simples) a −300 MB (site pesado) por aba ainda não vista; zero CPU até a aba abrir.

**Risco.** Baixo. A página demora um pouco mais ao abrir a aba (carrega na hora). Mitigação: opção "Carregar abas de fundo na hora" nas configurações, desligada; no perfil Desempenho, ligada.

**Esforço.** P. `openInBackground` (menu do botão direito) passa a criar a aba no estado "suspensa sem fóssil". O Ctrl+clique chega como pop-up `background-tab` (`tab-guards.ts`), cuja página o Chromium já cria carregando; ali o Glove recusa o pop-up e abre a aba própria, que espera (só para links comuns, sem `window.opener`). Testes no `tab-manager` e benchmark com 5 abas abertas assim.

## 2. Janela minimizada ou tela bloqueada congela tudo

**O que é.** Quando a janela é minimizada ou o computador bloqueia a tela (`powerMonitor` `lock-screen`), o Glove congela **todas** as abas daquela janela, inclusive a ativa, com o mesmo mecanismo do FEAT-095. Ficam de fora as abas que tocam som, que estão em chamada (câmera ou microfone) ou que baixam algo. Ao restaurar a janela ou desbloquear, tudo volta.

**Benefício.** CPU. Hoje o FEAT-095 só congela abas de fundo; a aba ativa de uma janela minimizada continua com timers (mais lentos, mas rodando). Painéis de controle, chats e sites com anúncios animados gastam CPU para ninguém.

**Custo.** CPU da janela escondida → perto de zero; RAM igual.

**Risco.** Baixo. Um site que precisa rodar escondido (um cronômetro, notificações de chat) para de avisar enquanto a janela está minimizada. Mitigação: as mesmas exceções do FEAT-095 e uma opção para desligar.

**Esforço.** P. Ouvir `minimize`/`restore` da janela e `lock-screen`/`unlock-screen`; teste com o benchmark de CPU por aba ocupada do FEAT-095.

## 3. Menos animações

**O que é.** Uma opção "Menos animações", ligada no perfil Economia: GIFs e imagens animadas tocam **uma vez** e param (`webContents.setImageAnimationPolicy('animateOnce')`, existe no Electron 45), e os sites recebem `prefers-reduced-motion: reduce` (opção do Chromium na partida, como o escurecer sites do FEAT-065), o que faz muitos sites cortarem carrosséis e efeitos.

**Benefício.** CPU e GPU em páginas animadas; também ajuda quem tem sensibilidade a movimento (acessibilidade).

**Custo.** Negativo, estimado: depende da página. Medir com uma página de GIFs e um site com carrossel, CPU antes e depois.

**Risco.** Baixo. Um GIF que explica algo para no primeiro ciclo. Mitigação: clicar na imagem toca de novo (ou a opção desligada fora do Economia). O `prefers-reduced-motion` exige reiniciar, como o escurecer sites.

**Esforço.** P.

## 4. Sem "pings" e relatórios para outros sites

**O que é.** Três tipos de pedido que só servem para avisar alguém de que você fez algo:

- `<a ping="...">`: o clique num link manda um aviso ao endereço do `ping`. O Firefox e o Safari desligam; o Chromium deixa ligado. Desligar com `hyperlinkAuditingEnabled=false` no `blink-settings` que o Glove já usa.
- `navigator.sendBeacon` e `ping` para **outro site**: bloqueados no `request-gate` (tipo `ping`); os do próprio site continuam, para não quebrar nada.
- Relatórios de CSP e da Reporting API (`cspReport`) para **outro site**: levam o endereço da página visitada. Bloqueados do mesmo jeito.

**Benefício.** Privacidade: menos pedidos que entregam o que você clicou e onde estava. O Ghostery já pega os pings de rastreadores conhecidos; isto pega os desconhecidos.

**Custo.** Zero; um pedido a menos por clique em link com `ping`.

**Risco.** Baixo. Algum site pode contar mal os cliques dele; nada para o usuário.

**Esforço.** P. Teste E2E com uma página que usa `ping`, `sendBeacon` e `report-uri` para outro endereço local.

## 5. Aviso de download disfarçado

**O que é.** Antes de salvar, o Glove confere o nome e a origem do arquivo e pede confirmação quando:

- a extensão final é de programa ou script (`.exe`, `.msi`, `.bat`, `.cmd`, `.ps1`, `.scr`, `.vbs`, `.js`, `.AppImage`, `.sh`...) **e** antes dela há outra extensão de documento (`fatura.pdf.exe`);
- o nome tem um caractere de inverter a direção do texto (U+202E e parentes), o truque que mostra `fatura‮fdp.exe` como `fatura.exe.pdf`;
- um programa vem por HTTP (sem cadeado).

O aviso mostra o nome real, com a extensão destacada, e os botões "Cancelar" (padrão) e "Salvar mesmo assim".

**Benefício.** Segurança contra o golpe mais comum de anexo e download falso. A regra é uma função pura, fácil de testar.

**Custo.** Zero.

**Risco.** Baixo: um aviso a mais em downloads legítimos de programas por HTTP (raros hoje).

**Esforço.** P. Função pura em `domain/downloads` com testes; o diálogo usa o mesmo padrão do diálogo de protocolo (FEAT-012).

## 6. Buscar nas abas abertas (Ctrl+Shift+A)

**O que é.** Uma lista que abre com Ctrl+Shift+A (ou um botão no fim da barra de abas): todas as abas de todas as janelas normais, inclusive as suspensas, filtradas pelo que se digita (título e endereço). Setas escolhem, Enter vai para a aba, Delete fecha. Janelas privadas e do Tor só aparecem na própria janela.

**Benefício.** Com muitas abas, os títulos ficam ilegíveis; achar a aba certa evita abrir o mesmo site de novo (o que custa RAM). Complementa o "Ir para a aba" da barra (FEAT-088).

**Custo.** Zero em repouso: a lista de abas já está no estado da UI. Abre como painel ao lado (FEAT-075), sem foto da página.

**Risco.** Baixo.

**Esforço.** P.

## 7. Faxina automática de sites esquecidos

**O que é.** Cookies, armazenamento (localStorage, IndexedDB), cache e service workers de um site que você **não visita há 30 dias** são apagados sozinhos, uma vez por dia. Ficam os sites da lista "manter" do FEAT-046 e os sites dos favoritos. O prazo é configurável (7, 30, 90 dias ou nunca). Nas configurações, "Faxina: 14 sites esquecidos foram limpos este mês".

**Benefício.** Privacidade: um rastreador que você encontrou uma vez não fica com um identificador para sempre. O Safari faz algo parecido só com o armazenamento de scripts, em 7 dias; aqui vale para tudo e o usuário escolhe. Também libera disco.

**Custo.** Zero em repouso; uma varredura por dia (lista de cookies e de origens com dados) de poucos milissegundos.

**Risco.** Médio. O usuário perde o login de um site que usa raramente. Mitigação: favoritos e "manter" ficam de fora; o padrão pode ser "nunca" até o usuário ligar (decidir na spec). Precisa guardar a data da última visita por site (só o domínio e o dia, nunca na janela privada), separada do histórico, que pode estar desligado.

**Esforço.** M.

## 8. Backup criptografado num arquivo, com pasta de sincronização opcional

**O que é.** Em duas etapas:

1. **Exportar e importar um backup** de favoritos, configurações, exceções por site, regras pessoais e sites mantidos, num arquivo `.glove` cifrado com uma senha (scrypt + AES-256-GCM, do `node:crypto`, sem dependência nova). Serve para trocar de computador ou reinstalar.
2. **Pasta de sincronização (opcional):** o usuário escolhe uma pasta que ele mesmo já sincroniza (Syncthing, OneDrive, Google Drive, pendrive). O Glove grava o arquivo cifrado lá quando algo muda e lê ao iniciar, juntando os favoritos dos dois lados. Nenhum servidor nosso, nenhuma conta: é a "sincronização local criptografada" do pedido.

O histórico e os cookies ficam de fora (grandes e sensíveis demais).

**Benefício.** A função que mais faz falta para quem usa dois computadores, sem quebrar o pilar de não ter conta nem servidor.

**Custo.** Zero em repouso; ao gravar, uma cifragem de poucos KB. A etapa 2 lê o arquivo só na partida e quando a janela ganha foco, sem vigiar a pasta.

**Risco.** Médio. Senha esquecida = backup perdido (não há recuperação, por desenho). A junção de favoritos editados nos dois computadores ao mesmo tempo precisa de regra clara (o mais recente vence por item). **Precisa de decisão:** "Sincronização e contas" está em "Fora de escopo" no `TODO.md`. Proponho registrar num ADR que **sincronizar por arquivo cifrado, sem conta e sem servidor**, entra no escopo; conta e servidor continuam fora.

**Esforço.** M: a etapa 1 é um PR; a etapa 2, outro.

**Resultado (2026-11-29).** Feito em dois PRs: backup cifrado (FEAT-111) e pasta de sincronização (FEAT-112), com o ADR-0020. Favoritos são juntados item por item, com a última sincronização como base. Configurações e regras vão inteiras; se os dois lados mudaram, vale a do computador em uso.

## 9. Capturar a página

**O que é.** No menu do botão direito da página e por Ctrl+Shift+S: "Capturar área visível" (`webContents.capturePage`, já usado pelo Glove) e "Capturar página inteira". O PNG vai para a pasta de downloads e aparece no gerenciador de downloads. Nada vai à rede.

**Benefício.** Função comum (Firefox, Edge, Vivaldi) que hoje exige outro programa.

**Custo.** Zero em repouso; a captura gasta memória só enquanto o PNG é montado.

**Risco.** Baixo para a área visível. A página inteira precisa do protocolo do DevTools (`Page.captureScreenshot` com `captureBeyondViewport`) via `webContents.debugger`, o que é um mecanismo privilegiado: anexar só durante a captura e soltar logo depois, com teste. Abas do modo cofre não capturam.

**Esforço.** P para a área visível; M com a página inteira.

## 10. Leitor de PDF embutido (spike)

**O que é.** Ficou pendente na rodada anterior: não se sabe se o leitor de PDF do Chromium abre nas abas do Glove. O spike abre um PDF por link e por arquivo local no Electron 45.5 real (aqui e no Windows do Matheus) e mede a memória. Se abrir, a spec só trata a barra (endereço, cadeado) e o download; se não abrir, o PDF continua indo para downloads e o item é descartado ou vira uma proposta de leitor leve própria.

**Benefício.** Abrir um PDF sem baixar nem abrir outro programa.

**Custo.** A medir (o leitor do Chromium é uma extensão interna e roda num processo próprio enquanto o PDF está aberto).

**Risco.** Médio: o leitor do Chromium tem histórico de falhas de segurança; precisa ficar no sandbox e ser atualizado com o Electron.

**Esforço.** P (spike).

## 11. Interface em Preact em vez de React (spike medido)

**O que é.** Trocar React 19 por Preact (com `preact/compat`) só no processo da interface, medir RAM e tempo de partida da UI e decidir pelo número.

**Benefício.** O Preact tem cerca de 4 KB contra cerca de 45 KB do React DOM (comprimidos); menos código para analisar na partida e um heap menor.

**Custo.** Estimado −1 a −5 MB no processo da interface e partida um pouco mais rápida. **Descartar se o ganho medido for menor que 2 MB**, como foi feito com as páginas internas sob demanda (#151).

**Risco.** Médio: compatibilidade de recursos novos do React 19 e das bibliotecas de teste; é uma dependência nova a avaliar (licença MIT, manutenção ativa).

**Esforço.** M (spike num ramo; só vira PR se ganhar).

**Resultado (2026-11-29).** Medido e descartado: o heap de JavaScript da interface caiu 0,9 MB e o processo dela ficou no ruído, abaixo dos 2 MB combinados. Detalhes em `docs/benchmarks/README.md`.

## 12. Partida mais rápida: medir e adiar o que não precisa (spike)

**O que é.** Medir, com marcas de tempo no processo principal, o que acontece entre abrir o Glove e a primeira página aparecer (carregar o motor do bloqueador, abrir o SQLite, ler preferências, montar a UI, conferir atualização de listas). O que não é preciso para a primeira página passa para depois dela, sem perder proteção: **o bloqueador continua pronto antes do primeiro pedido**.

**Benefício.** Abrir mais rápido, e menos CPU no pico da partida.

**Custo.** A medir; o benchmark já tem o tempo de inicialização como linha de base.

**Risco.** Baixo, desde que o teste de privacidade (nenhum pedido antes do bloqueador) continue verde.

**Esforço.** P (spike + o que a medição apontar).

**Resultado (2026-11-29).** Medido e descartado. Do `ready` à janela, o código do Glove leva 35–55 ms, e o que daria para adiar soma menos de 3 ms. Ler o motor do bloqueador mais cedo não adiantou o motor. Detalhes em `docs/benchmarks/README.md`.

---

## Sobreposição com as rotinas diárias

As três rotinas (RAM/CPU 8:47, aparência 14:07, novas funções 18:43) escolhem uma melhoria pequena por dia. Para não haver dois PRs da mesma coisa:

- os itens **2, 3, 11 e 12** combinam com a rotina de RAM e CPU; o **3** também com a de aparência;
- os itens **4, 5, 6 e 9** combinam com a de novas funções;
- o que o Matheus escolher desta lista sai das rotinas, e as rotinas conferem este arquivo antes de escolher.

## Ficaram de fora

- **Modo leitura:** já existe (FEAT-086).
- **Bloquear sites públicos de acessar a rede local (`localhost`, `192.168.*`):** o Electron 45 já pede a permissão `local-network-access`, e o `permission-gate` do Glove nega tudo que não conhece. Vale só um teste E2E confirmando, que cabe na rotina de novas funções.
- **Picture-in-picture com botão no vídeo:** não confirmei se o Electron 45 abre a janela flutuante; testar antes de propor.
- **Teto do cache de disco:** a faxina (item 7) já limpa o cache dos sites esquecidos; um teto fixo ganha pouco.
- **Gerenciador de senhas, grupos de abas e contêineres:** os motivos da rodada anterior continuam valendo.
