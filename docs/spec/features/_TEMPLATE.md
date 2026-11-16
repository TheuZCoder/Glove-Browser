<!--
  TEMPLATE DE SPEC DE FEATURE — Glove Browser
  Como usar:
    1. Copie este arquivo para docs/spec/features/NNN-nome-da-feature.md
       (NNN = próximo número livre; nome em kebab-case, igual ao da branch).
    2. Preencha as seções. Apague os comentários de ajuda.
    3. Abra a branch feature/NNN-nome-da-feature a partir de develop.
    4. O primeiro commit da branch é esta spec com Status "Proposto".
  Seções marcadas (opcional) podem ser removidas se não se aplicarem.
  Guia completo: docs/WORKFLOW.md
-->

# FEAT-NNN — Nome da feature

| Campo | Valor |
|---|---|
| **Status** | Rascunho · Proposto · Aprovado · Em desenvolvimento · Em homologação · Concluído |
| **Branch** | `feature/NNN-nome-da-feature` |
| **Requisitos** | RF-XXX-NN, RNF-XXX-NN (de `docs/spec/01-requisitos.md`) |
| **Pilar principal** | Segurança · Privacidade · Bloqueador · Recursos |
| **Fase do TODO** | Fase N |
| **ADRs relacionados** | ADR-NNNN ou "nenhum" |
| **Autor / data** | Nome · AAAA-MM-DD |

## 1. Problema

<!-- O que o usuário não consegue fazer hoje, ou o que está ruim. Uma ou duas frases, sem falar de solução. -->

## 2. Objetivo e fora de escopo

**Objetivo:** <!-- O resultado observável quando a feature estiver pronta. -->

**Fora de escopo:**
- <!-- O que esta feature NÃO vai fazer, para evitar crescimento descontrolado (YAGNI). -->

## 3. Histórias de usuário

- Como **<tipo de usuário>**, quero **<ação>** para **<benefício>**.

## 4. Critérios de aceite

<!--
  Escreva cada critério como comportamento verificável (Dado / Quando / Então).
  Cada critério recebe um ID (CA-01, CA-02...) e vira pelo menos um teste.
-->

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | | | | unitário · integração · E2E · manual |
| CA-02 | | | | |

## 5. Comportamento e interface

<!-- Fluxo principal, fluxos alternativos e estados de erro. Inclua esboço ou descrição da UI e atalhos de teclado. -->

**Fluxo principal**
1.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| | | |

**Acessibilidade:** <!-- foco, ordem de Tab, nomes acessíveis, atalhos. -->

**Textos:** <!-- chaves de i18n novas (ui/i18n/pt-BR). -->

## 6. Design técnico

### 6.1 Onde o código vai morar

<!-- Marque as camadas tocadas (ver docs/spec/02-arquitetura.md). -->

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | | |
| `application` | | |
| `infrastructure` | | |
| `main/ipc` + `contracts` | | |
| `ui` | | |

### 6.2 Contratos IPC (opcional)

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `dominio:acao` | | `Result<..., GloveError>` | |

### 6.3 Dados persistidos (opcional)

<!-- Arquivo/tabela, formato, versão do esquema, migração, o que acontece no modo privado. -->

### 6.4 Dependências novas (opcional)

| Pacote | Versão | Licença | Tamanho | Manutenção | Por que não dá para evitar |
|---|---|---|---|---|---|
| | | | | | |

## 7. Privacidade, segurança e recursos

<!-- Obrigatório. Responda cada pergunta; "não se aplica" é uma resposta válida, mas precisa estar escrita. -->

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? (se sim, atualizar ADR-0005) | |
| Grava algo em disco? Como se comporta no modo privado? | |
| Expõe algo novo à página web ou à UI via IPC? Como o remetente e a entrada são validados? | |
| Pede alguma permissão sensível? | |
| Impacto esperado de memória/CPU e como será medido | |
| Algum dado pode ir para log? Qual? | |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | | `src/main/domain/...test.ts` |

## 9. Tarefas

<!-- Quebre em passos pequenos, cada um vira um commit (Conventional Commits). Copie as principais para o TODO.md. -->

- [ ] Spec aprovada
- [ ] `domain`: ...
- [ ] `infrastructure`: ...
- [ ] `ui`: ...
- [ ] Testes dos critérios de aceite
- [ ] Documentação atualizada (README, requisitos, ADRs)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | | | |

## 11. Homologação

<!-- Preenchido antes do merge de develop para main. -->

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| AAAA-MM-DD | Criação |
