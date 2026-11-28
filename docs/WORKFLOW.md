# Workflow de desenvolvimento

**Última revisão:** 2026-11-16 · Base: Spec-Driven Development (ver [README.md](README.md)) e [ADR-0010](adr/0010-fluxo-de-git.md)

Todo trabalho segue o mesmo caminho, sempre a partir dos mesmos modelos:

| Tipo de trabalho | Modelo | Onde salvar | Branch |
|---|---|---|---|
| Funcionalidade nova ou melhoria | [spec/features/_TEMPLATE.md](spec/features/_TEMPLATE.md) | `docs/spec/features/NNN-nome.md` | `feature/NNN-nome` |
| Correção de bug | [spec/bugs/_TEMPLATE.md](spec/bugs/_TEMPLATE.md) | `docs/spec/bugs/BUG-NNN-nome.md` | `bugfix/NNN-nome` |
| Decisão de arquitetura | [adr/0000-modelo.md](adr/0000-modelo.md) | `docs/adr/NNNN-nome.md` | junto com a feature, ou `docs/nome` |
| Só documentação | — | — | `docs/nome` |
| Ferramentas, dependências, CI | — | — | `chore/nome` |

Exemplo preenchido: [spec/features/001-contador-de-bloqueios.md](spec/features/001-contador-de-bloqueios.md).

Como escrever o código (pastas, tamanho, nomes, comentários e testes): [CONVENCOES.md](CONVENCOES.md).

## Branches

```
main ◄──── (PR após homologação) ──── develop ◄──── (PR) ──── feature/NNN-nome
                                               ◄──── (PR) ──── bugfix/NNN-nome
```

- **`main`**: somente versões homologadas. Recebe apenas PR vindo de `develop` (ou `hotfix/*`, ver abaixo). Push direto bloqueado.
- **`develop`**: todo o desenvolvimento integrado. Alvo padrão de todos os PRs.
- **`feature/NNN-nome`**: tudo que é novo. `NNN` é o número da spec; `nome` em kebab-case, sem acentos. Ex.: `feature/001-contador-de-bloqueios`.
- **`bugfix/NNN-nome`**: correção de bug. Ex.: `bugfix/004-aba-nao-fecha-com-ctrl-w`.
- **`hotfix/nome`** (só em emergência): correção crítica de segurança já lançada; sai da `main`, volta para `main` e para `develop`.
- **`docs/nome`** e **`chore/nome`**: documentação e manutenção sem mudança de comportamento.

## Passo a passo de uma feature

1. **Ideia.** Confirme que existe um requisito em [spec/01-requisitos.md](spec/01-requisitos.md). Se não existir, adicione-o (com ID) como parte desta feature.
2. **Spec.** Copie o template para `docs/spec/features/NNN-nome.md`, preencha e marque como `Proposto`.
3. **Branch.** `git switch develop && git pull && git switch -c feature/NNN-nome`.
4. **Commit da spec.** `docs(feat-NNN): especifica <nome>`. Se houver decisão de arquitetura, crie o ADR no mesmo commit.
5. **Aprovação da spec.** Abra o PR para `develop` como *draft* já com a spec. A spec é revisada antes do código. Ao aprovar, Status → `Aprovado`.
6. **Implementação.** Um commit por tarefa da seção 9, em Conventional Commits (`feat(blocker): ...`, `test(blocker): ...`). Testes nascem dos critérios de aceite (CA-NN).
7. **Pronto para revisão.** Lint, typecheck e testes verdes; spec com Status `Em desenvolvimento` → `Em homologação`; tire o PR de *draft*.
8. **Merge em `develop`.** Squash ou merge, mantendo o título no padrão Conventional Commits.
9. **Homologação.** Gere o build de produção a partir de `develop`, verifique a seção 11 da spec e anote quem homologou.
10. **Release.** PR `develop` → `main`, tag `vX.Y.Z`, spec com Status `Concluído`, `TODO.md` atualizado.

## Passo a passo de um bugfix

1. Copie o template de bug para `docs/spec/bugs/BUG-NNN-nome.md` e preencha a reprodução.
2. `git switch -c bugfix/NNN-nome` a partir de `develop`.
3. Escreva primeiro o teste que reproduz o bug e confirme que falha (`test: reproduz BUG-NNN`).
4. Corrija (`fix(<módulo>): <descrição> (BUG-NNN)`), registre a causa raiz e abra o PR para `develop`.

## Numeração

- Features e bugs usam sequências separadas de três dígitos: `001`, `002`... O próximo número é o maior existente na pasta + 1.
- O número nunca é reaproveitado, mesmo se a spec for rejeitada (marque `Status: Rejeitado`).

## Commits

Formato [Conventional Commits](https://www.conventionalcommits.org/pt-br/): `tipo(escopo): descrição no imperativo`.

| Tipo | Uso |
|---|---|
| `feat` | Funcionalidade nova (branch `feature/*`) |
| `fix` | Correção de bug (branch `bugfix/*`) |
| `docs` | Somente documentação |
| `test` | Somente testes |
| `refactor` | Mudança interna sem alterar comportamento |
| `perf` | Melhoria de desempenho ou consumo |
| `chore` | Build, CI, dependências |

Escopos sugeridos: `tabs`, `navigation`, `blocker`, `privacy`, `permissions`, `suspension`, `ui`, `ipc`, `storage`, `build`.

## Checklist do PR

O [template de PR](../.github/pull_request_template.md) é preenchido automaticamente pelo GitHub e reflete a Definição de Pronto (RNF-QUA).
