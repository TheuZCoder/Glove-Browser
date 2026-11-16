# ADR-0001 — Registrar decisões de arquitetura com ADRs

**Status:** Aceito (exigido pelas diretrizes do projeto)
**Data:** 2026-11-16
**Requisitos afetados:** RNF-QUA

## Contexto
As diretrizes do projeto pedem que decisões significativas fiquem registradas em ADRs curtos, e o desenvolvimento segue Spec-Driven Development.

## Decisão
- Cada decisão significativa vira um arquivo `docs/adr/NNNN-titulo-em-kebab-case.md`, a partir de `0000-modelo.md`.
- ADRs não são editados depois de `Aceito`, exceto para corrigir erros de digitação ou marcar `Substituído por`.
- Uma decisão é "significativa" quando afeta: dependências de produção, fronteiras entre processos/camadas, privacidade, segurança, formato de dados persistidos, ou requisições de rede feitas pelo navegador.
- Decisões ainda abertas ficam resumidas em `docs/DECISOES-EM-ABERTO.md`.

## Consequências
PRs que introduzem uma decisão significativa precisam incluir ou atualizar um ADR.
