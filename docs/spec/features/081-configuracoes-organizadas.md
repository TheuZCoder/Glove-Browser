# FEAT-081 — Configurações organizadas, com busca e navegação

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/081-configuracoes-organizadas` |
| **Requisitos** | RF-NAV-15 (novo), RNF-A11Y-01, RNF-A11Y-02, RNF-A11Y-03, RNF-PERF-01 |
| **Pilar principal** | Recursos (usabilidade da interface) |
| **Fase do TODO** | Fase 14 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, a pedido do Matheus · 2026-11-28 |

## 1. Problema

A página de configurações cresceu para 15 seções empilhadas numa coluna só, sem ordem lógica (Downloads aparece depois de DNS seguro, Atualizações no meio da privacidade). Para achar "proxy" ou "cookies" é preciso rolar e ler tudo. Os grupos de opções (`radiogroup`) não seguem o padrão de teclado: cada opção é uma parada de Tab e as setas não fazem nada.

## 2. Objetivo e fora de escopo

**Objetivo:** as 15 seções ficam em 6 grupos com nome (Geral, Privacidade e segurança, Bloqueador, Rede, Desempenho, Sobre), uma navegação lateral leva a cada grupo e marca onde o usuário está, e uma busca filtra as seções pelo nome e por palavras-chave. As opções seguem o padrão `radiogroup` (setas trocam, uma parada de Tab por grupo) e ganham um marcador visual. Tudo continua valendo na hora, como antes.

**Fora de escopo:**
- Mudar o que cada configuração faz, ou o texto de cada uma.
- Mostrar um grupo por vez (abas): quebraria a lista única que os E2E e o leitor de tela já percorrem, e a economia de DOM é desprezível.
- Destacar o termo buscado dentro do texto das seções.
- Atalho de teclado para a busca (Ctrl+F já é "procurar na página", lido pelo principal).

## 3. Histórias de usuário

- Como **usuário**, quero **digitar "proxy" e ver só o que importa** para **não rolar 15 cartões**.
- Como **usuário**, quero **ver as configurações em grupos com nome** para **entender onde cada coisa mora**.
- Como **usuário de teclado ou leitor de tela**, quero **trocar opções com as setas** para **não passar por cada opção com Tab**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Configurações abertas | — | As seções aparecem em 6 grupos, na ordem Geral, Privacidade e segurança, Bloqueador, Rede, Desempenho, Sobre; cada grupo tem título (`h2`) e as seções viram `h3` | unitário (catálogo) + E2E |
| CA-02 | Configurações abertas | O usuário clica num grupo da navegação lateral | A página rola até o grupo, o foco vai para o título dele e o item fica com `aria-current` | E2E |
| CA-03 | Configurações abertas | Digita "proxy" (ou "Proxy", "próxy") na busca | Só "Proteção de IP" fica visível; acento e caixa não importam; o leitor de tela ouve quantas seções foram achadas | unitário + E2E |
| CA-04 | Busca sem resultado | Digita "xyzzy" | Aparece "Nenhuma configuração encontrada" e nenhum grupo | unitário + E2E |
| CA-05 | Busca com texto | Aperta Esc na busca | A busca é limpa e a página continua aberta; um segundo Esc fecha | E2E |
| CA-06 | Foco numa opção de um `radiogroup` | Aperta seta para a direita/baixo (ou esquerda/cima, Home, End) | A próxima opção é escolhida e recebe o foco; só a opção escolhida está na ordem de Tab | unitário + E2E |
| CA-07 | Tema claro e escuro | — | Toda cor nova usa `light-dark()`; sem violações do axe na página (E2E de acessibilidade existente) | E2E |
| CA-08 | Janela estreita (< 760 px) | — | A navegação vira uma faixa horizontal acima das seções, sem rolagem horizontal da página | manual |

## 5. Comportamento e interface

**Fluxo principal**
1. Ao abrir, o foco vai para a busca ("Buscar nas configurações"). O topo (título, busca e fechar) fica preso no alto ao rolar.
2. À esquerda, a navegação "Seções das configurações" lista os 6 grupos com ícone. Clicar rola até o grupo. Ao rolar, o item do grupo visível fica marcado (`IntersectionObserver`, sem ouvir `scroll`).
3. Digitar filtra: seções sem o termo (título ou palavras-chave) ficam com `hidden`, grupos sem nenhuma seção somem e somem também da navegação. As seções escondidas continuam montadas, então formulários meio preenchidos não se perdem.
4. Esc na busca com texto limpa a busca; com a busca vazia, Esc fecha a página como antes.

**Agrupamento**

| Grupo | Seções |
|---|---|
| Geral | Buscador, Aparência, Ao abrir o Glove, Downloads |
| Privacidade e segurança | Privacidade, Limpar dados de navegação, Limpar ao sair, Permissões lembradas, Diário de permissões |
| Bloqueador | Bloqueador |
| Rede | Proteção de IP, DNS seguro |
| Desempenho | Uso de memória |
| Sobre | Atualizações, Sobre o Glove |

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Busca sem resultado | "Nenhuma configuração encontrada para "x"." | nada |

**Acessibilidade:** busca é `type="search"` com rótulo; resultado anunciado por `role="status"`. Navegação é `<nav>` com botões e `aria-current`. Títulos `h1` → `h2` (grupo) → `h3` (seção) → `h4`. `radiogroup` com tabindex móvel e setas, como no padrão ARIA. Foco visível em tudo; transições curtas e cortadas por `prefers-reduced-motion`.

**Textos:** `t.settings.searchLabel`, `searchPlaceholder`, `searchResult`, `noResults`, `navLabel`, `groups.*`, `keywords.*` em `ui/i18n/pt-BR/settings.ts`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `ui` | `features/settings/settings-catalog.ts` (+ teste) | Grupos, seções e a busca, como funções puras |
| `ui` | `features/settings/SettingsNav.tsx`, `SettingsSearch.tsx`, `use-active-group.ts` (virou `use-active-section.ts` no FEAT-083) | Navegação lateral, busca e qual grupo está na tela |
| `ui` | `features/settings/radio-keys.ts` (+ teste), `Choice.tsx`, `RadioGroup.tsx` | Setas no `radiogroup` |
| `ui` | `SettingsPage.tsx`, seções (`h2`→`h3`), `styles/settings.css` | Layout em duas colunas e visual |

Sem IPC, contrato ou dado novo.

### 6.4 Dependências novas

Nenhuma. Os ícones vêm do `lucide-react`, que já está no projeto.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede? | Não. |
| Grava algo em disco? | Não. A busca vive só enquanto a página está aberta. |
| Expõe algo novo via IPC? | Não. |
| Pede permissão sensível? | Não. |
| Impacto de memória/CPU | Só com a página aberta: um `IntersectionObserver` (sem ouvir `scroll`) e a filtragem de 15 textos curtos a cada tecla. Sem animação contínua, sombra grande, `backdrop-filter` ou blur. Medido em 2026-11-28 (Linux, 3 aberturas por build): com a página fechada, processo da UI igual (~155 MB nos dois); com a página aberta, ~158 MB contra ~155 MB antes (+3 a 4 MB, a área pintada ficou mais larga), que voltam ao fechar. Tirar o topo fixo não mudou nada. Total do Glove dentro do ruído (±8 MB). Decisão: aceitar, por ser só com a página aberta. |
| Algum dado vai para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-03, CA-04 | Grupos na ordem, toda seção num grupo só, busca sem acento e caixa | `src/ui/features/settings/settings-catalog.test.ts` |
| CA-06 | Próxima opção para cada tecla, com volta no fim | `src/ui/features/settings/radio-keys.test.ts` |
| CA-01..CA-06 | Fluxos na interface real | `tests/e2e/settings-navigation.spec.ts` |
| CA-07 | axe nas configurações | `tests/e2e/accessibility.spec.ts` (existente) |

## 9. Tarefas

- [x] Spec
- [x] Catálogo de grupos e busca, com testes
- [x] Navegação lateral, busca e grupo ativo
- [x] `radiogroup` com setas
- [x] Visual: duas colunas, topo fixo, opções com marcador, temas claro e escuro
- [x] E2E e capturas antes/depois

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Um grupo por vez ou tudo numa página com navegação? | Abas · Página única | Página única: busca e leitor de tela veem tudo, E2E existentes seguem valendo |
| 2 | Aparência em grupo próprio? | Próprio · Dentro de Geral | Dentro de Geral: um grupo com uma seção de mesmo nome repetiria o título |
| 3 | Foco inicial ao abrir | Busca · Título | Busca: o caminho mais curto para achar uma configuração |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [x] Memória medida: igual com a página fechada, +3 a 4 MB só com ela aberta (§7)
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação |
