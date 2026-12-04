# FEAT-129 — Alvos de 24 px dentro dos painéis

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/129-alvos-nos-paineis` |
| **Requisitos** | RNF-A11Y-04 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-12-04 |

## 1. Problema

O FEAT-127 levou a 24 px os alvos da barra de abas. Uma varredura de todo botão e link visível na tela principal, nas configurações, no histórico, nos favoritos e no painel de proteção achou três alvos que ainda ficavam abaixo dos 24 × 24 px da WCAG 2.2 (critério 2.5.8):

- o X que fecha os painéis da barra (proteção, downloads, pop-ups bloqueados e buscar nas abas): 28 × 22 px;
- o link "Ver quem te segue entre sites" do recibo de rastreio no painel de proteção: 15 px de altura;
- os botões da trilha da pasta nos favoritos: 23 px de altura.

## 2. Objetivo e fora de escopo

**Objetivo:** os três controles com pelo menos 24 × 24 px, sem mudar o desenho.

**Fora de escopo:**
- Campos de texto: a caixa clicável em volta já passa de 24 px.
- Caixas de marcar e botões de opção das configurações (13 px): o rótulo inteiro também marca a opção, o que a WCAG 2.5.8 aceita; mudar o tamanho nativo é outro trabalho.

## 3. Histórias de usuário

- Como **quem tem a mão menos firme ou usa touchpad**, quero **acertar o X do painel e os links dele sem mirar** para **não clicar na página por engano**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | O painel de proteção aberto | Mede o botão "Fechar painel" | Tem 24 × 24 px ou mais | E2E |
| CA-02 | O painel de proteção aberto | Mede o link do recibo | Tem 24 px de altura ou mais | E2E |
| CA-03 | A página de favoritos aberta | Mede o botão da trilha | Tem 24 px de altura ou mais | E2E |

## 5. Comportamento e interface

1. O X do topo dos painéis passa a ser um quadrado de 28 × 28 px com o ícone de 16 px centrado; como o componente `PopoverHead` é o mesmo nos quatro painéis, todos mudam juntos.
2. O link do recibo ganha altura mínima de 24 px (texto e cor iguais).
3. Os botões da trilha dos favoritos ganham altura mínima de 24 px.

Capturas antes/depois (ampliadas): `glove/alvos-nos-paineis/` nos arquivos do projeto. Visualmente nada muda, só a área de clique.

**Estados de erro:** não se aplica (só CSS).

**Acessibilidade:** a ordem de Tab e os nomes acessíveis continuam iguais.

**Textos:** nenhum novo.

## 6. Design técnico

| Camada | Arquivos alterados | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/app/styles/panels.css`, `trackers.css`, `bookmarks.css` | Tamanho dos alvos |

Nenhuma cor nova.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava nada. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero: só tamanho em CSS, sem animação, sombra ou nada residente; benchmark não se aplica. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | Mede a caixa do X e do link no painel de proteção | `tests/e2e/target-size.spec.ts` |
| CA-03 | Mede o primeiro botão da trilha dos favoritos | `tests/e2e/target-size.spec.ts` |

Os dois testes falham sem a mudança de CSS e passam com ela.

## 9. Tarefas

- [x] Spec
- [x] `ui`: alvos de 24 px
- [x] Testes dos critérios de aceite (falham antes, passam depois)
- [x] Documentação atualizada (TODO)

## 10. Decisões e perguntas em aberto

Nenhuma.

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-04 | Criação e implementação (rotina diária de aparência e acessibilidade) |
