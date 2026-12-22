# 16 — Hotfix: pedido, MR e Entrega

risco: alto   <!-- abre caminho para produção; papel em operação que mergeia na `main`; migração de banco; escrita no GitLab -->
base: workspace@6721a4f · esteira-api@6aaa0cc · esteira-frontend@0ab08fa · 2026-12-22
flag: sim   <!-- `Features:E3c`: desligado, as rotas, o botão e o bloco não existem e a Abertura segue como hoje. Só vale com `Features:P1`, `E1a`, `E1c` e `E3` -->
preview: features/entregas — rota `/entregas` (bloco "Hotfixes pedidos" e botão "Pedir hotfix")

## Contexto necessário
- CONTEXT-MAP.md (Hotfix, Atalho, Entrega, Fluxo, Artefato, Fatia, Rollback, Papéis)
- docs/adr/0027-hotfix-pedido-e-origem-da-correcao.md · 0010-acoes-do-bot.md · 0021 · 0023-etapas-do-fluxo.md (versão, papéis, autoaprovação) · 0025 ("Hotfix") · 0003-erros.md · 0014-identificadores.md
- docs/contrato-leitura-esteira.md (item 11, pedido de hotfix) · docs/agents/esteira-deploy.md ("Hotfix") · docs/agents/padrao-api.md · padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- specs/feature/painel/01-painel-de-fatias.md (leitor de hotfix) · 02-review-e-aprovacao.md · 04-merge-com-sha-e-reabrir.md · entrega/12-abertura-por-selecao.md · entrega/15-lista-de-entregas.md · entrega/05-aprovacoes-e-atalho.md
- docs/design/prototipos/prototipo-pedir-hotfix.html · prototipo-entregas.html (bloco de hotfixes) · prototipo-abrir-entrega.html (tipo Hotfix) · prototipo-entrega.html (cenários `hotfix`, `hotfix2`) · docs/design/principios.md
- esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md

## Ideia
Hoje a Esteira só lê os pedidos de hotfix (`GET /api/v1/aplicacoes/{id}/hotfixes`, da P1). A E3c fecha o caminho da ADR-0027: a pessoa **pede** o hotfix (a Esteira cria a issue), acompanha o pedido na tela Entregas, **aprova ou reprova a MR `hotfix/*`** (o bot mergeia) e, com a MR na `main`, **abre a Entrega de hotfix**: um Projeto, sem Fatias, versão PATCH, QA e HML normais e Atalho opcional.

Decisões desta fatia:
- **Quem pede:** Membro da Aplicação ou MOR.
- **Quem pediu não aprova** a MR, o QA nem o HML (o MOR aprova, como autoaprovação, com motivo). **"Quem escreveu" é coberto só por quem pediu**: a Esteira não liga o autor da MR no GitLab a uma Pessoa. Limite assumido: um terceiro que escreva a MR não é impedido de aprovar.
- **Comando do agente:** não há comando próprio nesta fatia. A tela mostra uma frase pronta para colar no Claude Code; o `/hotfix <n>` é a issue ai-base#1.
- **Entrega de hotfix não tem Liberação:** conclui quando a produção é confirmada.
- **Item 9 do template** (template-ci#4) não bloqueia: sem ele, MR que não cita a issue deixa o pedido em "Aguardando a correção".

Fica de **fora**: "Hotfix pronto para abrir a Entrega" no Aguardando você e e-mail (**E3b**); "MRs mergeadas sem Fatia" (item 9); preview da MR de hotfix; prioridade do hotfix na fila do HML e da produção (segue a fila e o Substituir de hoje); Projetos da própria Esteira (ADR-0025).

## Dados
Migração `expand`:
- **Pedido de hotfix** (tabela nova, só dos pedidos feitos pela Esteira): Aplicação, Projeto, número da issue, motivo, executor (`agente` | `humano`), quem pediu, quando. Único por Aplicação + issue.
- **Entrega:** `Tipo` (`normal` padrão | `hotfix`) e, no hotfix, a referência ao pedido. Índice único: no máximo uma Entrega **não cancelada e não superada** por pedido (o mecanismo que libera o índice é do executor).
- `TipoMudanca.Patch`; Fluxo de Entrega hotfix nasce **sem Fatias** (no normal, `entrega.sem-fatias` continua).
- **Ação do bot:** as ações de MR passam a aceitar um pedido de hotfix no lugar do código da Fatia (chave de idempotência própria).

## Backend
- **Pedir:** `POST /api/v1/aplicacoes/{id}/hotfixes` `{ projetoId, motivo, executor }`. Cria a issue `Hotfix: <motivo>` com `ready-for-human` no workspace (mesmo desenho do `PedidoDeLimpeza`, com trava) e grava o pedido. Motivo: 1 a 200 caracteres, uma linha. Texto do usuário na descrição vai escapado (sem quick action nem menção).
- **Listar:** `GET /api/v1/hotfixes?aplicacaoId=` (bloco da lista), das Aplicações em que a pessoa tem papel. Por item: issue, motivo, Aplicação, Projeto, executor, quem pediu, estado, MR (link, CI), `entregaId`, `permissoes`. Falha do GitLab em uma Aplicação vira aviso, não derruba as outras. Reusa `DerivadorDeHotfix`; issue **fechada sem MR mergeada** sai do bloco; pedido com Entrega concluída sai do bloco. Issue `Hotfix:` criada à mão aparece sem "quem pediu" e sem Projeto, só com os links (sem ações).
- **Aprovar, reprovar, reabrir a MR:** `POST /api/v1/aplicacoes/{id}/hotfixes/{issue}/{aprovar|reprovar|reabrir}`, Aprovador técnico ou MOR. Mesmas regras da Fatia (CI verde, merge preso ao `sha`, reprovar comenta e fecha, API do bot por outbox).
- **Abrir Entrega:** `POST /api/v1/aplicacoes/{id}/hotfixes/{issue}/entrega`, Membro ou MOR. Confere pedido Pronto para Entrega **no repositório do Projeto do pedido** e que o último SHA verde da `main` **contém o merge** da MR. Nome da Entrega = motivo (cortado em 80). Dispara o QA como na Entrega normal.
- **Travas:** o hotfix **não** sofre `projeto-em-rollback`, `projeto-com-fluxo-parado` nem `projeto-com-limpeza-pendente` (abertura e, para o rollback, também a promoção para produção). `main-vermelha`, gate de segurança e ocupação continuam.
- **Aprovações do Fluxo:** quem pediu não aprova QA nem HML (`DecidirEtapa` e `PermissoesDoFluxo`). "Quem abriu não confirma produção" e o Atalho ficam como estão.
- **Estado e versão:** Entrega hotfix usa `ProximaPatch`, encerra com a produção concluída (sem `publicada-aguardando-liberacao`), não entra na Liberação nem gera Notas. Cancelada ou Superada: o pedido volta a Pronto para Entrega.
- **Leituras:** Entrega e item da lista ganham `tipo`; a leitura da Entrega hotfix traz motivo, issue e MR; a Abertura devolve as Fatias que "vão junto" e as limpezas pendentes como avisos.
- **Auditoria:** pedir, aprovar, reprovar, reabrir e abrir registrados.

## Frontend
- Tela Entregas: botão **Pedir hotfix** (Membro/MOR) e bloco **Hotfixes pedidos** acima da lista, com estado, links e ações por `permissoes` (Aprovar e Reprovar em MR aberta, Reabrir em MR fechada por reprovação, Abrir Entrega em Pronto). Marca "hotfix" na linha da lista.
- Rota `entregas/pedir-hotfix` (antes de `entregas/:id`), conforme o protótipo. Depois de criar: link da issue, próximos passos e, com executor `agente`, a **frase para copiar**: número da issue, workspace, branch `hotfix/*` a partir da `main`, TDD, `/code-review`, MR citando a issue, não mergear.
- Abertura: o radio **Hotfix** deixa de ser desativado; escolhe um pedido Pronto (um Projeto, sem tabela de Fatias nem tipo da mudança), mostra `patch → X.Y.Z` e os avisos. O protótipo diz "usa o Atalho": vale a ADR-0027 (**opcional**, QA e HML normais).
- Tela da Entrega: pill Hotfix, caixa "Correção" (executor, issue, MR), "sem Fatias" e sem a etapa Liberação.
- Preview: sessão falsa com pedidos nos três estados. Vazio, carregando e erro tratados.

## Infra
Flag `Features:E3c` (API e `features.json`), desligado. Token do bot já tem escopo `api`.

## Critérios (EARS)
1. Quando um Membro ou o MOR pede um hotfix, a API deve criar a issue `Hotfix: <motivo>` com `ready-for-human` no workspace e gravar Projeto, motivo, executor e quem pediu.
2. Se o motivo está vazio, passa de 200 caracteres ou tem quebra de linha, ou o executor é inválido, a API deve recusar (400), sem criar issue.
3. Se a pessoa não tem papel na Aplicação, a API deve responder 404 em todas as rotas de hotfix; com papel sem a operação, 403.
4. Se o Projeto não é da Aplicação, está inativo ou é da própria Esteira, a API deve recusar (`hotfix.projeto-invalido`).
5. Se o GitLab falha ao criar a issue, a API deve devolver o erro e não gravar o pedido.
6. Se duas requisições simultâneas iguais pedem o mesmo hotfix (Aplicação, Projeto, motivo), a API deve criar uma só issue e um só pedido, nunca 500.
7. Quando o motivo contém menção, quick action ou marcação, a issue não deve notificar ninguém nem executar comando.
8. Quando a lista de hotfixes é pedida, a API deve devolver só os das Aplicações com papel (MOR: todas), com estado, MR e `permissoes`, sem as issues fechadas sem MR mergeada nem os pedidos de Entrega concluída.
9. Se o GitLab falha em uma Aplicação, a API deve devolver as demais com um aviso.
10. Quando um Aprovador técnico ou o MOR aprova uma MR de hotfix com CI verde, o bot deve mergeá-la na `main`, preso ao `sha` da cabeça.
11. Quando a MR é reprovada (comentário obrigatório), o bot deve comentar e fechar a MR; quando reaberta, deve reabrir a mesma MR.
12. Se o CI da MR não está verde ou não há MR no estado que a ação exige, a API deve recusar, sem criar Ação do bot.
13. Se quem pediu tenta aprovar a MR, a API deve recusar (403); o MOR que pediu pode, com motivo obrigatório, registrado como autoaprovação.
14. Se duas requisições simultâneas decidem a mesma MR (aprovar/aprovar, aprovar/reprovar), a API deve aceitar uma e tratar a outra como repetição ou recusar (409), nunca 500 nem duas Ações.
15. Quando um Membro ou o MOR abre a Entrega de um pedido Pronto, a API deve criar Entrega `hotfix` com um Fluxo, sem Fatias, sobre o último SHA verde da `main`, e disparar o QA.
16. Se o pedido não está Pronto para Entrega no repositório do Projeto, a API deve recusar (`hotfix.nao-pronto`).
17. Se o último SHA verde da `main` não contém o merge da MR, a API deve recusar (`hotfix.correcao-sem-pipeline-verde`).
18. Se duas requisições simultâneas abrem a Entrega do mesmo pedido, a API deve criar uma e recusar a outra (`hotfix.entrega-ja-aberta`, 409), nunca 500.
19. Enquanto o Projeto está em rollback, com Fluxo parado ou com limpeza pendente, a API deve permitir abrir o hotfix; em rollback, deve permitir também levá-lo à produção.
20. Se quem pediu o hotfix (não MOR) tenta aprovar o QA ou o HML, a API deve recusar (403) e `permissoes` deve vir sem `podeAprovar`.
21. Quando a produção de um hotfix é confirmada, a versão deve somar 1 no Z da maior publicada.
22. Quando a produção de um hotfix conclui, a Entrega deve encerrar como concluída, sem Liberação.
23. Quando a Entrega de hotfix é cancelada ou superada, o pedido deve voltar a Pronto para Entrega e aceitar nova abertura.
24. Quando a tela Entregas abre, ela deve mostrar o bloco "Hotfixes pedidos" com as ações permitidas e o botão Pedir hotfix só para quem pode pedir, e marcar as Entregas de hotfix na lista.
25. Quando um pedido com executor `agente` é criado, a tela deve mostrar a frase pronta para copiar; com `humano`, os passos da correção.
26. Quando o tipo Hotfix é escolhido na Abertura, a tela deve listar só os pedidos Prontos, mostrar a versão `patch` prevista e os avisos, sem bloquear.
27. Quando a Entrega é de hotfix, a tela dela deve mostrar o motivo, a issue e a MR, "sem Fatias" e nenhuma etapa de Liberação.
28. Enquanto `Features:E3c` está desligado, a API deve responder 404 nas rotas novas e a tela não deve mostrar botão, bloco, rota nem o radio Hotfix habilitado.

## Testes
Marca `E3c` em todos.
- **Domínio:** 13, 15, 20–23 (Fluxo sem Fatias, Patch, encerramento, autoaprovação).
- **Aplicação:** 1–5, 8–12, 16, 17, 19 com GitLab falso.
- **Integração (PostgreSQL real, barreira):** 6, 14, 18; índice único e migração.
- **API:** 2, 3, 28 e texto escapado (7).
- **Front (Vitest + Playwright + axe nas telas novas):** 24–28.
