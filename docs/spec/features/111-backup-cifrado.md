# FEAT-111 — Backup cifrado

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/111-backup-criptografado` |
| **Requisitos** | RF-DAT-10 (novo) |
| **Pilar principal** | Privacidade e dados |
| **Fase do TODO** | Fase 19 (item 8 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md), etapa 1) |
| **ADRs relacionados** | [ADR-0020](../../adr/0020-sincronizacao-por-arquivo-cifrado.md) |
| **Autor / data** | Glove · 2026-11-29 |

## 1. O que é

Em **Configurações › Geral › Backup**, o usuário digita uma senha e:

- **Exportar backup…** grava um arquivo `.glove` cifrado, no lugar que ele escolher.
- **Importar backup…** lê um arquivo `.glove` com a senha e restaura o que há nele.

Serve para trocar de computador ou reinstalar. A pasta de sincronização é a etapa 2.

## 2. O que vai no arquivo

| Vai | Fica de fora |
|---|---|
| Favoritos (como o HTML da exportação de favoritos) | Histórico |
| Todas as preferências: exceções por site, sites mantidos ao limpar, cofre, JavaScript desligado, permissões, zoom, proxy, DNS, aparência… | Cookies e dados de sites |
| Regras pessoais e listas adicionadas, com o texto baixado | Downloads, sessão aberta, registros de rastreadores e de permissões |

## 3. Como funciona

- **Cifra** (ADR-0020):
  - A chave sai do scrypt (N = 2¹⁷, r = 8, p = 1) com um sal aleatório. A conta roda fora da linha principal e usa ~128 MB por um instante.
  - O conteúdo é cifrado com AES-256-GCM e um nonce aleatório. O cabeçalho é autenticado.
- **Senha:**
  - Tem de ter pelo menos 8 caracteres e ser repetida para exportar.
  - Ela não é guardada: sem ela, o backup não abre, e não há como recuperar.
- **Restaurar:**
  - Todas as partes são conferidas antes de gravar: senha errada, arquivo mexido ou backup de um Glove mais novo não mudam nada.
  - Os favoritos entram numa pasta "Do backup", sem apagar os que já existem.
  - Preferências e regras são trocadas pelas do backup. As regras valem na hora; algumas preferências (as que já pedem reinício) valem depois de reiniciar o Glove.
- **Rede:** nenhuma. O Glove só lê e grava o arquivo escolhido pelo usuário.

## 4. Critérios de aceite

- **CA-01** — Exportar grava um arquivo `.glove` em que os favoritos não aparecem em texto.
- **CA-02** — Importar com a senha errada avisa e não muda nada.
- **CA-03** — Importar com a senha certa volta as configurações às do backup.
- **CA-04** — Os favoritos do backup aparecem na pasta "Do backup".
- **CA-05** — Exportar só fica disponível com as duas senhas iguais e de 8 caracteres ou mais.
- **CA-06** — Um arquivo com o cabeçalho mexido, de versão desconhecida ou com custo de scrypt exagerado é recusado.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-02, CA-06 (cifra) | `src/main/infrastructure/backup/sealed-file.test.ts` |
| Unitário | Envelope e nome do arquivo | `src/main/domain/backup/backup-contents.test.ts` |
| Unitário | CA-03, CA-04, nada gravado com uma parte ruim | `src/main/application/backup.test.ts` |
| Unitário | Regras restauradas conferidas pelo motor | `src/main/application/custom-filters-service.test.ts` |
| E2E | CA-01 a CA-05 | `tests/e2e/backup.spec.ts` |

## 11. Homologação

- [ ] No Windows, exportar, reinstalar ou usar outro perfil, e importar: favoritos, exceções e regras voltam
- [ ] O tempo de exportar e importar num computador comum (o scrypt leva menos de 1 s)
- [ ] O arquivo aberto num editor de texto não mostra nenhum endereço
- **Homologado por / data:**
