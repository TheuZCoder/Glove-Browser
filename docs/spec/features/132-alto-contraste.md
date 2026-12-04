# FEAT-132 — Alto contraste do Windows: interruptores e estados escolhidos visíveis

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/132-alto-contraste` |
| **Requisitos** | RNF-A11Y-05 (novo), RNF-A11Y-04 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-12-04 |

## 1. Problema

Com o alto contraste do Windows ligado (Configurações → Acessibilidade → Temas de contraste), o Chromium entra no modo de cores forçadas: troca as cores da UI pelas da paleta do usuário e apaga fundos e sombras. Tudo o que o Glove distinguia só pelo fundo sumia:

- **Interruptor** (painel de proteção e configurações): trilho e bolinha viravam a cor do fundo e não tinham borda. O controle desaparecia inteiro; ligado e desligado eram iguais.
- **Opção escolhida** (Aparência, buscador e outros grupos de opção): a marca cheia ficava vazia, igual às outras.
- **Aba atual**: igual às abas de trás.
- **Item atual da navegação das configurações** e **opção escolhida pelo teclado** nas sugestões da barra e na busca nas abas: sem destaque.

Achado junto: ao lado de um texto longo (por exemplo, "Modo mini automático"), o interruptor encolhia até virar uma bolinha de 24 px, também nos temas claro e escuro.

O axe da auditoria (FEAT-030) não emula cores forçadas, então nada disso aparecia nos testes.

## 2. Objetivo e fora de escopo

**Objetivo:** no modo de cores forçadas, interruptor, opção escolhida, aba atual, item atual das configurações e opção escolhida pelo teclado usam as cores de destaque do sistema (`Highlight` / `HighlightText`) e continuam visíveis. O interruptor nunca encolhe.

**Fora de escopo:**
- Mudar qualquer cor dos temas claro e escuro: as regras novas só valem dentro de `@media (forced-colors: active)`.
- Páginas dos sites: o próprio Chromium aplica as cores forçadas a elas.
- Janela privada e Tor: seguem a mesma regra (as classes são as mesmas), sem tratamento à parte.

## 3. Histórias de usuário

- Como **quem usa o alto contraste do Windows por baixa visão**, quero **ver os interruptores e saber se estão ligados** para **ligar e desligar proteções sem adivinhar**.
- Como **quem navega pelo teclado com alto contraste**, quero **ver qual aba, opção ou sugestão está escolhida** para **saber onde estou**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Cores forçadas ligadas, painel de proteção aberto numa página | olho os interruptores | a bolinha se destaca do trilho nos dois estados, e o trilho ligado se destaca do painel e do desligado | E2E |
| CA-02 | Cores forçadas, configurações abertas | olho a opção escolhida e a navegação | a marca da opção escolhida, o grupo atual e a seção atual têm fundo diferente do fundo do sistema (`Canvas`) | E2E |
| CA-03 | Cores forçadas, duas abas | olho a faixa de abas | a aba atual tem fundo diferente de `Canvas` | E2E |
| CA-04 | Qualquer tema, configurações abertas | o texto ao lado do interruptor é longo | o interruptor mantém 40 px de largura | E2E |
| CA-05 | Cores forçadas | escolho uma sugestão da barra ou uma aba na busca nas abas pelas setas | a opção escolhida fica com fundo de destaque | manual (captura) |

## 5. Comportamento e interface

**Fluxo principal**
1. O usuário liga um tema de contraste no Windows.
2. A UI do Glove passa a usar a paleta do sistema; os estados escolhidos ficam na cor de destaque dele.

**Estados de erro e como aparecem ao usuário:** não há; é só CSS.

**Acessibilidade:** as cores são palavras-chave do sistema (`Canvas`, `ButtonText`, `Highlight`, `HighlightText`), escolhidas pelo usuário no Windows, que garante o contraste entre elas. O anel de foco (FEAT-101) já aparecia, porque é contorno.

**Textos:** nenhum novo.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/app/styles/forced-colors.css` (novo), `src/ui/app/styles.css` | Regras dentro de `@media (forced-colors: active)`; `forced-color-adjust: none` só nos elementos de estado, com cores do sistema |
| `ui` | `src/ui/app/styles/panels.css` | `.switch` com `flex: none` |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero: ~50 linhas de CSS no arquivo que o Vite já junta, sem JS, sem animação, sem nada residente. Fora do alto contraste, a media query não casa e nenhuma regra é aplicada. Benchmark não rodado porque nada muda no consumo. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-04 | E2E com `emulateMedia({ forcedColors: 'active' })` lendo o CSS calculado (falham os quatro sem a mudança) | `tests/e2e/forced-colors.spec.ts` |
| CA-05 | Capturas antes/depois | project files `glove/alto-contraste/` |

## 9. Tarefas

- [x] Spec
- [x] `ui`: `forced-colors.css` e `flex: none` no interruptor
- [x] Testes dos critérios de aceite
- [x] Documentação atualizada (requisitos RNF-A11Y-05, TODO)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Como destacar o estado escolhido | Borda mais grossa · cores do sistema com `forced-color-adjust: none` | Cores do sistema: é o que o próprio Windows usa para seleção, e borda mais grossa mexeria no layout |

## 11. Homologação

- [ ] Ligar um tema de contraste no Windows (Configurações → Acessibilidade → Temas de contraste) e conferir interruptores, opção escolhida, aba atual e sugestões
- [ ] Testado em: Windows
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-04 | Criação |
