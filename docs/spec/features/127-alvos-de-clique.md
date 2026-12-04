# FEAT-127 — Alvos de clique de 24 px e X da aba visível

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/127-alvos-de-clique` |
| **Requisitos** | RNF-A11Y-04 (novo), RNF-A11Y-03 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-11-30 |

## 1. Problema

Três controles da UI ficavam 1 px abaixo do alvo mínimo de 24 × 24 px da WCAG 2.2 (critério 2.5.8): o botão de fechar da aba, o alto-falante da aba que toca som (ambos 23 × 23) e o interruptor dos painéis e das configurações (39 × 23). São os controles mais clicados da barra de abas e quem tem tremor ou usa touchpad erra mais neles.

Além disso, o X de fechar a aba tinha `opacity: 0.7`. A cor calculada parecia boa, mas o ícone aparecia com 2,8:1 sobre a aba no tema claro e 2,8:1 na aba selecionada do escuro, abaixo dos 3:1 que a WCAG 1.4.11 pede para ícones de controle. O axe da auditoria (FEAT-030) não mede nem tamanho de alvo nem opacidade.

## 2. Objetivo e fora de escopo

**Objetivo:** fechar aba, alto-falante e interruptor com pelo menos 24 × 24 px, e o X da aba com contraste ≥ 3:1 nos dois temas, em toda aba (normal, sob o mouse e selecionada).

**Fora de escopo:**
- Campos de texto (barra de endereço, busca): a caixa clicável em volta já passa de 24 px.
- Mudar o desenho dos controles; só o tamanho cresce 1 px e o X perde a transparência.

## 3. Histórias de usuário

- Como **quem tem a mão menos firme ou usa touchpad**, quero **acertar o X da aba e o interruptor sem precisar mirar** para **não abrir a aba errada ou deixar de ligar uma proteção**.
- Como **quem enxerga pouco**, quero **ver o X da aba com clareza** para **saber onde fechar**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | A janela com uma aba | Mede o botão de fechar | Tem 24 × 24 px ou mais | E2E |
| CA-02 | Uma aba tocando som | Mede o alto-falante | Tem 24 × 24 px ou mais | E2E |
| CA-03 | O painel de proteção aberto | Mede o interruptor | Tem 24 px de altura ou mais | E2E |
| CA-04 | Tema claro e escuro | Lê cor, opacidade e fundo do X | Opacidade 1 e contraste ≥ 3:1 | E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. O X de fechar e o alto-falante da aba passam de 23 para 24 px; o X deixa de ficar a 70% de opacidade (sob o mouse continua ganhando fundo e cor mais forte).
2. O interruptor passa de 39 × 23 para 40 × 24 px, e a bolinha de 17 para 18 px.

Contraste do X (cor sobre o fundo da aba), antes → depois:

| Tema | Aba de fundo | Sob o mouse | Selecionada |
|---|---|---|---|
| Claro | 2,8 → 4,9 | 2,7 → 4,5 | 3,2 → 6,4 |
| Escuro | 3,2 → 5,0 | 2,9 → 4,4 | 2,8 → 4,1 |

Capturas antes/depois (ampliadas): `glove/alvos-de-clique/` nos arquivos do projeto.

**Estados de erro e como aparecem ao usuário:** não se aplica (só CSS).

**Acessibilidade:** o botão de fechar continua fora da ordem de Tab (teclado fecha com Delete ou Ctrl+W, FEAT-030); a mudança é para quem usa mouse ou toque.

**Textos:** nenhum novo.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/app/styles/tabs.css`, `src/ui/app/styles/panels.css` | Tamanho dos alvos e opacidade do X |

Nenhuma cor nova: o X usa a mesma `light-dark(#515c75, #8a95ae)` de antes, agora opaca.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava nada. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero: só muda tamanho em CSS e tira uma `opacity` (menos uma camada a compor, se tanto). Sem animação, sombra ou nada residente; benchmark não se aplica. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-03 | Mede a caixa do X e do primeiro interruptor do painel de proteção | `tests/e2e/target-size.spec.ts` |
| CA-02 | Mede o alto-falante no teste da aba com som | `tests/e2e/tab-audio.spec.ts` |
| CA-04 | Opacidade 1 e razão WCAG pelo CSS calculado, nos dois temas | `tests/e2e/target-size.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `ui`: 24 px e X opaco
- [x] Testes dos critérios de aceite (falham antes, passam depois)
- [x] Documentação atualizada (requisito RNF-A11Y-04, TODO)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Aumentar só a área clicável (padding invisível) ou o botão? | Área invisível · botão | Botão: 1 px a mais não muda o desenho e evita sobrepor o título da aba. |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-30 | Criação e implementação (rotina diária de aparência e acessibilidade) |
