# Glove Browser — MVP 0.1

Navegador **experimental** para desktop, baseado no motor Chromium do Electron, com interface React/TypeScript e bloqueio integrado de anuncios/rastreadores pela biblioteca Ghostery.

> **Estado atual:** codigo-fonte inicial. A aplicacao ainda nao e um browser de producao. Nao foi compilada nem testada end-to-end neste ambiente; o projeto precisa de `npm install` em um computador com internet.

## Documentacao e planejamento

O planejamento segue Spec-Driven Development: veja [docs/README.md](docs/README.md), as [decisoes em aberto](docs/DECISOES-EM-ABERTO.md) e o [TODO.md](TODO.md).

## Funcionalidades incluidas no codigo

- Navegacao Chromium com abas nativas `WebContentsView` (nao `<iframe>` e nao `<webview>`).
- Barra de pesquisa/endereco (DuckDuckGo), voltar, avancar, atualizar, parar, abrir/fechar abas.
- Atalhos `Ctrl+L`, `Ctrl+T`, `Ctrl+W`, `Ctrl+R`, `Alt+←`, `Alt+→`.
- Pagina de nova guia com atalhos de sites.
- Motor de filtros Ghostery para anuncios e rastreadores, com cache local das listas.
- Interruptor **global** para ativar/desativar bloqueio, persistente entre execucoes.
- Cookies e armazenamento web persistentes em perfil proprio do Electron.
- Isolamento de contexto, sandbox, sem Node.js exposto a sites, restricao de protocolos externos, permissoes sensiveis negadas por padrao.

## Requisitos

- Windows 10/11 (alvo inicial), Node.js **22+**, npm, internet para instalar dependencias e carregar filtros pela primeira vez.
- Recomenda-se VS Code ou outra IDE de sua preferencia.

## Como executar

Abra o terminal na pasta `glove-browser`:

```powershell
npm install
npm run dev
```

Para gerar versao de producao e abrir:

```powershell
npm run build
npm start
```

Para tentar gerar um **instalador Windows (.exe)** a partir do Windows:

```powershell
npm run dist:win
```

O instalador (apos a compilacao) devera ficar na pasta `release/`.

## Testes automatizados

```powershell
npm test
```

Cobre as regras basicas de resolucao da barra de enderecos e a rejeicao de protocolos como `javascript:` e `file:`.

## Estrutura

```
glove-browser/
  electron/
    main.ts          # abas, janela, eventos IPC, permissões, filtro de ads
    preload.ts       # API limitada para React acessar o processo principal
    navigation.ts    # resolve URL / transforma texto em busca
  src/
    App.tsx          # interface com guias, barra e home
    styles.css       # tema escuro
    shared/types.ts  # contratos entre renderer e main
  tests/             # testes de navegacao
  package.json
```

## Privacidade e limitacoes importantes

- O identificador de aplicacao e o perfil de sessao foram renomeados para Glove; dados locais de uma eventual instalacao anterior do Aegis nao sao migrados automaticamente.

- O bloqueador depende de filtros e nao garante bloquear **100%** dos anuncios, em especial conteudo servido pelo mesmo dominio de videos ou sites.
- O estado de protecao mostra **Indisponivel** quando o motor nao inicializa. A protecao so e considerada ativa quando a biblioteca foi carregada.
- O controle de bloqueio e **global** neste MVP; ainda nao ha lista de excecoes por dominio.
- A primeira inicializacao dos filtros pode depender de acesso a rede; filtros sao armazenados em cache para reinicios posteriores.
- Sites que solicitam camera, microfone, geolocalizacao e outras permissoes sensiveis sao negados por padrao. Um gerenciador seguro de permissoes e trabalho futuro.
- Ainda nao ha historico persistente visual, favoritos, downloads gerenciados, perfis independentes, sincronizacao, modo anonimo ou suporte a extensoes do Chrome.
- Alguns fluxos de autenticacao com pop-ups e protocolos externos podem nao funcionar nesta primeira versao.
- Usar Electron nao equivale a manter uma distribuicao completa do Chromium. Nao usar este MVP para navegacao bancaria ou operacoes sensiveis antes de auditoria, testes de seguranca, gerenciamento de atualizacoes e assinatura do aplicativo.

## Proximos marcos sugeridos

1. Testes reais de carga, sites e bloqueio; correcoes de compatibilidade e politica de permissoes.
2. Controle por dominio, listas personalizadas e contador de elementos/requisicoes bloqueadas.
3. Favoritos, historico e gerenciador de downloads.
4. Modo privado, restauracao de sessao, politicas de atualizacao automatica, assinatura.
5. Otimizacao de RAM por descarte de abas em segundo plano, empacotamento e CI.

## Licencas

O codigo original deste MVP esta sob MIT. Dependencias mantem licencas independentes: Ghostery Adblocker usa **MPL-2.0**; Electron/Chromium e demais bibliotecas possuem avisos/licencas proprios. Antes de redistribuir um binario publico, inclua os avisos de licenca exigidos por todas as dependencias.
# Glove-Browser
# Glove-Browser
# Glove-Browser
