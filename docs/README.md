# Documentação do Glove Browser

Este diretório guia o desenvolvimento por **Spec-Driven Development (SDD)**: nenhuma funcionalidade é implementada antes de existir uma especificação com requisitos identificados e critérios de aceite verificáveis.

## Mapa dos documentos

| Documento | Propósito |
|---|---|
| [spec/00-visao.md](spec/00-visao.md) | Visão do produto, pilares, público, objetivos e não objetivos |
| [spec/01-requisitos.md](spec/01-requisitos.md) | Requisitos funcionais (RF) e não funcionais (RNF) com IDs e critérios de aceite |
| [spec/02-arquitetura.md](spec/02-arquitetura.md) | Arquitetura proposta: processos, camadas, módulos, contratos IPC, estrutura de pastas |
| [spec/03-diagnostico-mvp.md](spec/03-diagnostico-mvp.md) | O que o código atual (MVP 0.1) já faz e o que precisa mudar para atender à spec |
| [spec/04-modelo-de-ameacas.md](spec/04-modelo-de-ameacas.md) | Ativos, adversários e ameaças que orientam as decisões de privacidade e segurança |
| [WORKFLOW.md](WORKFLOW.md) | **Como trabalhar:** branches `feature/*` e `bugfix/*`, passo a passo de feature e bug, commits |
| [spec/features/_TEMPLATE.md](spec/features/_TEMPLATE.md) | Template único para especificar toda feature nova (exemplo: [FEAT-001](spec/features/001-contador-de-bloqueios.md)) |
| [spec/bugs/_TEMPLATE.md](spec/bugs/_TEMPLATE.md) | Template para correções de bug |
| [IDEIAS-INEDITAS.md](IDEIAS-INEDITAS.md) | Proposta de 12 melhorias que nenhum outro navegador tem, a escolher antes de virar spec |
| [PROPOSTAS-MELHORIAS.md](PROPOSTAS-MELHORIAS.md) | 16 propostas de desempenho, interface e funções novas (2026-11-28), com o custo de RAM e CPU de cada uma, a escolher antes de virar spec |
| [PROPOSTAS-RODADA-3.md](PROPOSTAS-RODADA-3.md) | 12 propostas da 3ª rodada (2026-11-29): leveza, privacidade e funções novas, com custo de RAM e CPU, risco e esforço, a escolher antes de virar spec |
| [PROPOSTAS-GAMERS.md](PROPOSTAS-GAMERS.md) | 7 propostas para quem joga (2026-12-11): modo jogo, mouse preso em jogos do navegador, compartilhar tela, com custo de RAM e CPU, a escolher antes de virar spec |
| [DECISOES-EM-ABERTO.md](DECISOES-EM-ABERTO.md) | **Comece por aqui.** Lista das decisões que precisam ser tomadas, com opções e recomendação |
| [adr/](adr/) | Architecture Decision Records (ADRs), um arquivo por decisão |
| [../TODO.md](../TODO.md) | Plano de execução em fases, com tarefas ligadas aos requisitos |

## Fluxo SDD adotado

1. **Especificar.** Toda funcionalidade tem um requisito em `spec/01-requisitos.md` e uma spec própria em `spec/features/NNN-nome.md`, criada a partir do [template](spec/features/_TEMPLATE.md), com critérios de aceite escritos como comportamento observável.
2. **Decidir.** Escolhas com impacto em arquitetura, dependências, privacidade ou segurança viram um ADR (`Proposto` → `Aceito` ou `Rejeitado`).
3. **Planejar.** A tarefa entra no `TODO.md`, referenciando os IDs dos requisitos (ex.: `RF-ADB-03`).
4. **Implementar com testes.** Os testes derivam diretamente dos critérios de aceite.
5. **Revisar e homologar.** O PR só é mesclado se cumprir a Definição de Pronto (ver `spec/01-requisitos.md`, seção RNF-QUA) e se a documentação afetada foi atualizada. Detalhes em [WORKFLOW.md](WORKFLOW.md).

## Convenções de status

- **Rascunho**: em discussão, pode mudar livremente.
- **Proposto**: pronto para decisão do mantenedor.
- **Aceito**: vale como regra; mudar exige novo ADR que o substitua.
- **Substituído por ADR-XXXX** / **Rejeitado**.
