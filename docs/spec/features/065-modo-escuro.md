# FEAT-065 — Aparência: modo escuro, claro ou do sistema

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/065-modo-escuro` |
| **Requisitos** | RF-NAV-12 (novo), RNF-A11Y-03, RNF-PERF-02 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 10 |
| **ADRs relacionados** | ADR-0011 (opção do Chromium que só vale ao reiniciar) |
| **Autor / data** | Claude, a pedido do Matheus · 2026-11-27 |

## 1. Problema

O Matheus pediu "uma função de modo dark para o navegador". Hoje a interface do Glove só tem um tema, escuro, sem escolha. Os sites recebem o tema do sistema em `prefers-color-scheme`: num Windows claro, eles abrem claros dentro de um navegador escuro. E sites sem tema escuro ficam brancos de qualquer jeito.

## 2. Objetivo e fora de escopo

**Objetivo:** nas configurações, uma seção **Aparência** com três opções: **Sistema**, **Claro** e **Escuro**. A escolha muda na hora a interface e o tema que os sites veem. Uma opção à parte, desligada por padrão, escurece também os sites que não têm tema escuro.

**Fora de escopo:**
- Temas personalizados, cores de destaque e papéis de parede (YAGNI).
- Escurecer só alguns sites, ou exceções por site para o escuro forçado: o Chromium liga a opção para o processo inteiro.
- Inverter páginas com CSS (`filter: invert`) ou com script injetado: pinta a página inteira de novo a cada quadro, custa CPU e GPU e quebra imagens.
- Janela privada clara: ela continua roxa e escura, como nos outros navegadores.

## 3. Histórias de usuário

- Como **quem usa o Glove à noite**, quero **interface e sites escuros** para **não cansar a vista**.
- Como **quem prefere tema claro**, quero **uma interface clara** para **ler melhor de dia**.
- Como **quem troca o tema do sistema ao longo do dia**, quero que **o Glove acompanhe o sistema** para **não ter de mudar em dois lugares**.
- Como **quem lê sites que só têm fundo branco**, quero **escurecê-los também**, sabendo que pode haver erros de cor.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | as configurações abertas | o usuário escolhe Claro, Escuro ou Sistema | a interface troca de tema na hora, sem recarregar, e a escolha fica gravada | unitário e E2E |
| CA-02 | um site aberto que tem tema claro e escuro | o usuário troca a aparência | o site recebe o novo `prefers-color-scheme` sem recarregar, assim que volta a aparecer | E2E |
| CA-03 | a aparência clara | o usuário abre uma janela privada ou Tor | ela fica escura, como antes | E2E |
| CA-04 | "Escurecer também sites sem tema escuro" ligado | ainda na mesma execução | aparece o aviso "Reinicie o Glove para a mudança valer." | E2E |
| CA-05 | a opção ligada e o Glove reaberto | o usuário abre um site todo branco | o site aparece escuro; o aviso some | unitário e E2E |
| CA-06 | quem nunca escolheu, ou veio da versão anterior | abre o Glove | continua com o tema escuro de sempre e sem escuro forçado | unitário e E2E |
| CA-07 | um `preferences.json` com aparência desconhecida | o Glove abre | as preferências voltam ao padrão, como para qualquer campo inválido | unitário |
| CA-08 | o tema claro | o axe confere as telas principais | nenhuma violação WCAG 2.1 AA, como no escuro | E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. Configurações → Aparência: três botões de opção (Sistema, Claro, Escuro), com uma linha de explicação em cada um.
2. Abaixo, uma nota: "Vale para a interface e para os sites que têm tema claro e escuro. Janelas privadas ficam sempre escuras."
3. Um interruptor: "Escurecer também sites sem tema escuro". A dica avisa que o Chromium pode errar em imagens e gráficos e que gasta um pouco mais de CPU. Mudar a opção mostra "Reinicie o Glove para a mudança valer." até reiniciar.

**Como funciona**
- O processo principal muda `nativeTheme.themeSource` para `system`, `light` ou `dark`. O Chromium repassa isso ao `prefers-color-scheme` da interface, de todos os sites abertos e aos controles nativos (barras de rolagem, menus). Nada roda em segundo plano.
- A interface não tem código de tema em React. Toda cor do CSS é `light-dark(<claro>, <escuro>)`, e `:root` declara `color-scheme: light dark`: o Chromium escolhe o valor pela preferência acima. A janela privada declara `color-scheme: dark`.
- O fundo da janela (antes de a interface desenhar e ao redimensionar) acompanha o tema.
- O escuro forçado é o "modo escuro automático" do Chromium (`--blink-settings=forceDarkModeEnabled=true`). Ele vai na mesma opção `--blink-settings` que já desliga o prefetch de DNS (FEAT-039), porque o Chromium só guarda a última ocorrência. Ele escurece só o que não declara tema escuro, então sites com tema escuro e a interface do Glove no tema escuro não mudam.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Falha ao gravar a escolha | O tema muda mesmo assim nesta execução; a mensagem de erro de sempre das configurações | O aviso de gravação de preferências que já existe |
| Valor inválido pelo IPC | Nada muda | Pedido recusado pelo roteador (esquema `picklist`) |

**Acessibilidade:** as opções usam `role="radiogroup"` e `role="radio"` com `aria-checked`, como Buscador e Uso de memória. O interruptor tem nome acessível. As duas paletas passam pelo axe (CA-08).

**Textos:** `t.settings.appearance` em `ui/i18n/pt-BR/settings.ts`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `settings.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | `APPEARANCES`, `Appearance`, padrão; dois canais novos e seus esquemas |
| `domain` | `preferences.ts` | `appearance` e `forceDarkPages`, versão 19, com migração |
| `application` | `settings-commands.ts` | `setAppearance` (grava e aplica) e `setForceDarkPages` (só grava) |
| `infrastructure` | `electron/appearance.ts`, `electron/app-hardening.ts`, `electron/main-window.ts` | `themeSource`, cor de fundo da janela, valor de `--blink-settings` |
| `main/composition` | `appearance.ts`, `settings-handlers.ts`, `browser-snapshot.ts`, `window-handlers.ts`, `index.ts` | Montagem; as preferências lidas ao abrir valem para as opções do Chromium |
| `ui` | `features/settings/PreferenceSections.tsx`, `app/styles/*.css` | Seção Aparência; paleta clara com `light-dark()` |

`index.ts` estava no limite de 400 linhas: abrir janela privada e Tor foi para `window-handlers.ts`, e as duas opções que só valem ao reiniciar passaram a ler `startupPreferences`.

### 6.2 Contratos IPC

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `settings:set-appearance` | `picklist(['system', 'light', 'dark'])` | `Result<void>` | gravação falhou |
| `settings:set-force-dark-pages` | `boolean` | `Result<void>` | gravação falhou |

### 6.3 Dados persistidos

`preferences.json`, versão 19: `appearance` (padrão `dark`) e `forceDarkPages` (padrão `false`). Versões anteriores migram com os padrões. Valor desconhecido invalida o arquivo, como nos outros campos de escolha. Não há nada por janela, então o modo privado não muda nada.

### 6.4 Dependências novas

Nenhuma.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Duas preferências em `preferences.json`. Nada de navegação. |
| Expõe algo novo à página web ou à UI via IPC? | Dois canais da UI, com esquema e remetente conferidos pelo roteador. A página web só vê `prefers-color-scheme`, que ela já via. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Trocar o tema: uma repintura das telas visíveis, nada residente. O CSS da UI cresceu 5,1 KB (0,8 KB com gzip) e não há JavaScript novo de tema. O escuro forçado, desligado por padrão, custa CPU na pintura dos sites (o Chromium ajusta cores e classifica imagens); por isso é opcional e o texto avisa. |
| Algum dado pode ir para log? Qual? | Não. |
| Fingerprinting | `prefers-color-scheme` já era exposto (seguia o sistema). Agora segue a escolha; o padrão escuro é o mais comum entre quem usa o Glove. Nas janelas Tor, o Tor Browser fixa "claro"; o Glove não consegue escolher por janela (o tema do Electron é do processo inteiro) e registra isso como limitação. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | grava, aplica e publica; aplica mesmo com falha de gravação | `src/main/application/settings-commands.test.ts` |
| CA-01, CA-02, CA-06 | tema da UI e do site muda e fica gravado | `tests/e2e/appearance.spec.ts` |
| CA-03 | janela privada escura com aparência clara | `tests/e2e/appearance.spec.ts` |
| CA-04, CA-05 | aviso de reinício; site branco fica escuro depois de reabrir | `tests/e2e/appearance.spec.ts`, `src/main/infrastructure/electron/appearance.test.ts` |
| CA-06, CA-07 | migração da versão 18, valor inválido | `src/main/domain/preferences.test.ts`, `src/main/infrastructure/storage/migrations.test.ts` |
| CA-08 | axe nos dois temas | `tests/e2e/accessibility.spec.ts` |

Os testes E2E passaram a abrir o Electron com `colorScheme: null`: o Playwright emulava `prefers-color-scheme: light` em toda página, o que escondia a escolha do Glove.

## 9. Tarefas

- [x] Spec
- [x] `contracts` e `domain`: aparência e escuro forçado, versão 19
- [x] `application`: casos de uso
- [x] `infrastructure` e composição: `themeSource`, fundo da janela, `--blink-settings`
- [x] `ui`: seção Aparência e paleta clara em todo o CSS
- [x] Testes dos critérios de aceite
- [x] Documentação: requisitos e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Qual o padrão para quem nunca escolheu? | Escuro · Sistema | Escuro: é o Glove de hoje, e ninguém vê a interface mudar sozinha. Muda para Sistema se o Matheus preferir. |
| 2 | Como fazer o tema da UI? | `light-dark()` no CSS · variáveis CSS por papel · tema em React | `light-dark()`: zero JavaScript, o escuro fica idêntico ao de antes e cada cor nova mostra os dois valores lado a lado. |
| 3 | Como escurecer sites sem tema escuro? | Modo escuro automático do Chromium · `filter: invert` · script | Chromium: sai do pintor, sem repintar a página inteira, e respeita sites que já têm tema escuro. Só vale ao reiniciar. |
| 4 | Janela privada clara? | Sempre escura · segue a aparência | Sempre escura: o roxo é o que a identifica (FEAT-004). |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-27 | Criação e implementação |
