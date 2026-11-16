<!-- Título no padrão Conventional Commits: feat(escopo): ..., fix(escopo): ..., docs: ... -->

## Tipo
- [ ] Feature (`feature/NNN-nome`) · Spec: `docs/spec/features/NNN-nome.md`
- [ ] Bugfix (`bugfix/NNN-nome`) · Spec: `docs/spec/bugs/BUG-NNN-nome.md`
- [ ] Documentação (`docs/*`) · Manutenção (`chore/*`) · Hotfix (`hotfix/*`)

**Base do PR:** `develop` (somente releases e hotfixes vão para `main`)

## O que muda
<!-- Resumo em 2 a 5 linhas. Requisitos atendidos: RF-..., critérios: CA-... -->

## Como testar
<!-- Passos ou testes automatizados que comprovam os critérios de aceite. -->

## Definição de Pronto (RNF-QUA)
- [ ] `lint`, `typecheck` e testes relevantes passam
- [ ] Sem acoplamento novo entre React, IPC, navegação e mecanismos privilegiados
- [ ] Regras complexas em módulos pequenos com testes
- [ ] Dependências novas avaliadas (manutenção, licença, tamanho, segurança) ou nenhuma dependência nova
- [ ] Spec, requisitos, ADRs, README e TODO atualizados
- [ ] Sem regressão de memória, CPU, segurança ou privacidade (ou decisão documentada)
- [ ] Sem `any` injustificado, exceção silenciosa ou log com dados sensíveis

## Privacidade e segurança
- [ ] Não adiciona requisições de rede automáticas (ou ADR-0005 atualizado)
- [ ] Não expõe nada novo a páginas web; IPC novo valida remetente e entrada
