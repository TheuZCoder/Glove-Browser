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
| [DECISOES-EM-ABERTO.md](DECISOES-EM-ABERTO.md) | **Comece por aqui.** Lista das decisões que precisam ser tomadas, com opções e recomendação |
| [adr/](adr/) | Architecture Decision Records (ADRs), um arquivo por decisão |
| [../TODO.md](../TODO.md) | Plano de execução em fases, com tarefas ligadas aos requisitos |

## Fluxo SDD adotado

1. **Especificar.** Toda funcionalidade nasce como requisito em `spec/01-requisitos.md` (ou em uma spec de funcionalidade em `spec/features/<nome>.md` quando o assunto for grande), com critérios de aceite escritos como comportamento observável.
2. **Decidir.** Escolhas com impacto em arquitetura, dependências, privacidade ou segurança viram um ADR (`Proposto` → `Aceito` ou `Rejeitado`).
3. **Planejar.** A tarefa entra no `TODO.md`, referenciando os IDs dos requisitos (ex.: `RF-ADB-03`).
4. **Implementar com testes.** Os testes derivam diretamente dos critérios de aceite.
5. **Revisar.** O PR só é mesclado se cumprir a Definição de Pronto (ver `spec/01-requisitos.md`, seção RNF-QUA) e se a documentação afetada foi atualizada.

## Convenções de status

- **Rascunho**: em discussão, pode mudar livremente.
- **Proposto**: pronto para decisão do mantenedor.
- **Aceito**: vale como regra; mudar exige novo ADR que o substitua.
- **Substituído por ADR-XXXX** / **Rejeitado**.
