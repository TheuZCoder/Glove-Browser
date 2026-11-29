# ADR-0020 — Backup e sincronização por arquivo cifrado, sem conta nem servidor

**Status:** Aceito
**Data:** 2026-11-29
**Decisão relacionada:** item 8 de [PROPOSTAS-RODADA-3.md](../PROPOSTAS-RODADA-3.md), aprovado pelo Matheus; FEAT-111
**Requisitos afetados:** RF-DAT-10, RNF de privacidade (zero telemetria, ADR-0005)

## Contexto
"Sincronização e contas" estava em "Fora de escopo" no `TODO.md`. Quem usa dois computadores, ou reinstala o sistema, perde favoritos, exceções por site e regras pessoais. Uma sincronização comum precisa de conta e de servidor: o projeto não quer nenhum dos dois, porque guardar dados do usuário num servidor nosso quebra o pilar de privacidade.

## Opções consideradas
1. **Conta e servidor próprios**: sincroniza sozinho. Contras: um servidor para manter e proteger, dados do usuário fora da máquina dele, e uma conta que identifica a pessoa.
2. **Arquivo exportado em texto**: simples. Contras: favoritos, sites do cofre e proxy ficam legíveis para quem achar o arquivo num pendrive ou numa nuvem.
3. **Arquivo cifrado com uma senha que só o usuário sabe**: ele leva o arquivo como quiser (pendrive, Syncthing, OneDrive). Contras: senha esquecida é backup perdido, por desenho.

## Decisão
Opção 3, em duas etapas:

1. **Backup** (FEAT-111): exportar e importar um arquivo `.glove`. Ele leva os favoritos, todas as preferências e as regras pessoais (com o texto das listas baixadas). Histórico, cookies e dados de sites ficam de fora.
2. **Pasta de sincronização** (FEAT-112): o usuário escolhe uma pasta que ele mesmo já sincroniza. O Glove grava o arquivo cifrado lá e lê de volta, sem servidor. A chave derivada fica fechada pelo cofre de senhas do sistema; no Linux sem chaveiro, a sincronização não liga.

**Cifra:**
- A chave é derivada com scrypt (N = 2¹⁷, r = 8, p = 1), com um sal aleatório por arquivo.
- O conteúdo é cifrado com AES-256-GCM, com um nonce aleatório. O cabeçalho (versão e custo do scrypt) é autenticado.
- Tudo vem do `node:crypto`, sem dependência nova.
- Ao ler, um custo acima de N = 2²⁰, r = 16 ou p = 4 é recusado, para um arquivo forjado não travar o Glove.

**Conta e servidor continuam fora do escopo.**

## Consequências
- Nada vai à rede: o Glove só lê e grava um arquivo que o usuário escolheu.
- A senha não fica guardada. Sem ela, ninguém abre o arquivo, nem o usuário.
- Restaurar não apaga nada que já existe:
  - os favoritos entram numa pasta "Do backup";
  - as preferências e as regras são trocadas pelas do arquivo, conferidas pela mesma validação da leitura do disco;
  - algumas preferências valem depois de reiniciar, como já acontece ao mudá-las.
- Um campo novo nas preferências entra no backup sozinho. Um tipo novo de dado do usuário precisa de uma decisão explícita para entrar ou ficar de fora.
