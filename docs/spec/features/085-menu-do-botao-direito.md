# FEAT-085 — Menu do botão direito

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/085-menu-do-botao-direito` |
| **Requisitos** | RF-NAV-17 (novo), RF-PRV-09 |
| **Pilar principal** | Interface |
| **Fase do TODO** | Fase 17 (item 2 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

O Electron não tem menu de contexto padrão e o Glove não tinha um: o clique direito numa página não fazia nada. Não dava para abrir um link em outra aba, copiar o endereço de um link, salvar uma imagem ou colar num campo pelo mouse. E Ctrl+clique ou clique do meio num link abriam a aba nova já na frente, tirando o usuário da página.

## 2. Objetivo e fora de escopo

**Objetivo:** um menu nativo, montado a cada clique, com os itens do lugar clicado: link, imagem, campo editável, texto selecionado ou a página. Links abertos pelo menu, por Ctrl+clique ou pelo clique do meio entram em segundo plano, logo depois da aba ativa.

**Fora de escopo:**
- Menu da aba (fixar, duplicar, fechar as outras): vem com o item 7 (fixar aba).
- Imprimir e "salvar página como": item 8. "Esconder este elemento": item 11.
- Inspecionar elemento: o DevTools fica fechado no Glove.

## 3. Histórias de usuário

- Como **quem lê com muitas abas**, quero **abrir um link em segundo plano** para **continuar lendo a página em que estou**.
- Como **quem compartilha links**, quero **copiar o endereço já sem rastreio** para **não espalhar `utm_*` e `fbclid`**.

## 4. Critérios de aceite

- **CA-01** — Clique direito num link http(s): "Abrir link em nova aba", "Abrir link em janela privada" (só na janela normal) e "Copiar endereço do link". Em `mailto:` e outros esquemas, só copiar.
- **CA-02** — O endereço copiado sai sem os parâmetros de rastreio do RF-PRV-09.
- **CA-03** — Em imagem: abrir em nova aba e copiar o endereço (só http(s)), salvar (pelo gerenciador de downloads) e copiar a imagem.
- **CA-04** — Em campo editável: desfazer, refazer, recortar, copiar, colar e selecionar tudo, cada um ativo só quando o campo permite.
- **CA-05** — Com texto selecionado: copiar e "Pesquisar "…" no <buscador escolhido>", que abre a busca numa aba em segundo plano, mesmo que o texto pareça um site.
- **CA-06** — Num lugar vazio: voltar e avançar (ativos conforme o histórico) e recarregar.
- **CA-07** — Aba aberta pelo menu, por Ctrl+clique ou pelo clique do meio fica logo depois da ativa, sem trocar de aba. O limite de abas vale.
- **CA-08** — A janela Tor não oferece "janela privada" (ela sairia do Tor); a aba nova continua na janela Tor.

## 5. Comportamento e interface

O menu é o nativo do sistema (`Menu.popup`), no idioma do Glove. Grupos separados por linha: link, imagem, edição, seleção. Se nenhum grupo se aplica, aparece o grupo da página.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivo | Responsabilidade |
|---|---|---|
| Domínio | `domain/page-menu/page-menu.ts` | Função pura: itens do menu a partir do clique e da janela |
| Infraestrutura | `infrastructure/electron/page-menu.ts` | Menu nativo e a execução de cada item na página |
| Composição | `composition/page-menu.ts` | Liga o menu à janela: aba em segundo plano, janela privada, buscador |
| Aplicação | `application/tab-manager.ts` | `openInBackground` e pop-up com `disposition: 'background-tab'` |

Para caber no limite de 400 linhas, o estado das abas publicado para a UI saiu do `tab-manager.ts` para `tab-states.ts`, e a checagem de remetente do IPC foi para `composition/runtime.ts`.

## 7. Privacidade, segurança e recursos

- **Rede:** nenhum pedido novo. "Salvar imagem" passa pelo gerenciador de downloads, na sessão da aba.
- **Segurança:** só endereços http(s) abrem em aba; o resto só é copiado. A janela Tor não abre nada fora dela.
- **Memória/CPU:** zero em repouso. O menu nativo não vive no processo da UI e só existe enquanto está aberto.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-01 a CA-06, CA-08 | `domain/page-menu/page-menu.test.ts` |
| Unitário | Cada item chama a ação certa; link copiado sem rastreio | `infrastructure/electron/page-menu.test.ts` |
| Unitário | CA-07 | `application/tab-manager.background.test.ts` |
| E2E | A página tem o menu; clique do meio abre em segundo plano | `tests/e2e/page-menu.spec.ts` |

O menu nativo não pode ser clicado pelo Playwright; por isso a escolha dos itens e a execução têm teste unitário, e o E2E confere a ligação.

## 9. Tarefas

- [x] Regra dos itens com testes
- [x] Execução dos itens com testes
- [x] Aba em segundo plano no `TabManager`
- [x] Ligar o menu às janelas

## 10. Decisões e perguntas em aberto

- Os textos do menu ficam no domínio do processo principal: o i18n da UI não é alcançável dali (fronteira de camadas).

## 11. Homologação

- [ ] No Windows: clique direito em link, imagem, campo e texto mostra os itens certos
- [ ] "Copiar endereço do link" num link com `utm_source` cola sem ele
- [ ] Clique do meio num link abre a aba atrás, ao lado da atual
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
