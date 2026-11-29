# 04 — Merge preso ao `sha` e reabrir a MR

risco: alto   <!-- o merge é o gate que põe código na `main` (achado de segurança médio) e a rota nova de reabrir é protegida por papel -->
base: workspace@98e34bd · esteira-api@0eb492f · esteira-frontend@82f2335 · 2026-11-29
flag: sim   <!-- reaproveita `Features:P2`, como a P2b: a rota e o botão de reabrir nascem atrás dele; o `sha` no merge é correção e vale com o flag ligado -->
preview: features/fatias — rota `/fatias`
base:

## Contexto necessário
- CONTEXT-MAP.md (Fatia, Review da Fatia, Ação do bot, Papéis)
- docs/adr/0010-acoes-do-bot.md ("Reabrir a MR"), 0021-esteira-autoridade-do-processo.md (Reabrir; o `/implement-task` reabre a MR reprovada), 0024-painel-de-fatias.md (Em revisão: "reprovada e fechada mostra em correção"), 0003-erros.md, 0019-feature-flags-e-liberacao.md
- docs/agents/padrao-api.md (erros, flags) e padrao-frontend.md (camadas, flags, preview)
- specs/feature/painel/03-acoes-do-bot-na-mr.md (a P2b: porta `IGitLab`, executor, `Reexecutar`, "Fora desta fatia: rota ou botão para reabrir a MR") · specs/feature/painel/02-review-e-aprovacao.md (`AcaoBot`, `PreparadorDeDecisao`, permissões, flag `Features:P2`)
- esteira-api/docs/PENDENCIAS.md (as duas pendências da P2b: "Merge preso ao `sha`" e "Rota e botão de reabrir a MR") · esteira-frontend/docs/PENDENCIAS.md
- esteira-frontend/DESIGN.md · docs/design/prototipos/prototipo-painel-fatias.html (gaveta, Ações)

## Ideia
Duas coisas da P2b que ficaram de fora:

1. **Merge preso ao `sha` da cabeça.** O `aprovar` confere a pipeline verde na leitura da MR, mas o `PUT /merge` não manda `sha`: um commit empurrado na branch entre a leitura e o merge entraria na `main` sem CI verde, com o bot como autor. O merge passa a mandar o `sha` lido junto da pipeline verde; o GitLab recusa (409) se a cabeça mudou, e a Ação falha com `gitlab.merge-recusado`. Reexecutar relê a MR e confere a pipeline da cabeça nova.
2. **Reabrir a MR pela Esteira.** Fatia **em correção** (MR fechada pela reprovação, nenhuma aberta) ganha a Ação do bot `reabrir` — rota e botão. Hoje só o `/implement-task` reabre. É uma Ação como as outras: pedida, executada pelo consumer, com tentativa, idempotência, auditoria e Reexecutar.

Decididas na escrita da spec (sem ADR nova: seguem a ADR-0010/0021):
- **Papel:** a mesma operação de Aprovar e Reprovar (`DecidirFatia`).
- **Alvo:** a MR fechada mais recente de cada repositório da Fatia que não tem MR aberta; API primeiro, o front só depois que a da API confirma (mesma dependência do Reprovar).
- **Sem texto livre:** o comentário na MR é fixo, com o nome do humano ("Reaberta por …"), melhor-esforço, depois da reabertura. Nenhum comentário digitado, então nenhum diálogo: o botão pede uma confirmação simples.
- **Conta como decisão:** enquanto uma Ação `reabrir` está viva, Aprovar, Reprovar e outro Reabrir ficam recusados (`fatia.decisao-em-andamento`).
- **Depois de reaberta** a Fatia volta a Em revisão pela leitura do GitLab (sem estado novo na Esteira). O review (preview) não é reaberto sozinho: o humano pede Abrir review de novo.

Fora desta fatia: webhook e tempo real (T1); reabrir MR de hotfix (E3c); a citação do humano que ainda notifica `@usuario`/`#n` (pendência de baixo risco, fica na `PENDENCIAS.md`); mudança no template-ci.

## Dados
Sem migration: `Tipo` da `AcaoBot` é texto kebab-case (`EnumKebabConverter`); o valor `reabrir` entra no enum e na conversão. Chave de idempotência: `…:reabrir:<projeto>:<mr>:<tentativa>`, tentativa + 1 por falha ou cancelamento anterior da mesma MR, como as outras. `Comentario` continua nulo (só o Reprovar tem).

## Backend
Em `Esteira.Application/Fatias/Decisoes/` e `Esteira.AcL/GitLab/`.

**Merge com `sha`.**
- `IGitLab.MergearMergeRequestAsync` ganha o parâmetro `sha` (obrigatório). `GitLabHttp` manda `sha` no `PUT /merge_requests/:iid/merge` junto de `should_remove_source_branch=false` e `squash=false`; resposta 409 vira `gitlab.merge-recusado` (hoje 405/406 já viram; o 409 do `sha` diferente entra na mesma tabela).
- O executor do `aprovar` passa `mr.ShaCabeca` da mesma leitura que conferiu `StatusPipeline = success`. `ShaCabeca` nulo com a MR aberta → `gitlab.ci-nao-verde`, sem mergear.
- Muda a assinatura que a P2b congelou: atualizar `IGitLabLeituraEEscritaDaAcaoTests`, os fakes de integração (`AplicacoesHttpTests`, `ProjetosHttpTests`, `WorkspaceHttpTests`, `HotfixesHttpTests` e os demais que implementam `IGitLab`) e os testes do executor.

**Reabrir.**
- `TipoAcaoBot.Reabrir` (`reabrir` no texto). `AcaoBotEntity.Criar` exige `Comentario` nulo, como Aprovar e Abrir review.
- `ReabrirFatiaCommand(AplicacaoId, Codigo)` → `ReabrirFatiaHandler`, mesmo desenho do Reprovar (trava por Fatia, transação aberta pelo handler, auditoria sem texto, `AcaoBotPedida` no outbox, duplo clique devolve a Ação já gravada). Papel/estado vêm do `PreparadorDeDecisao`, que ganha a variante "Fatia em correção": Fatia `EmRevisao` com `EmCorrecao = true` devolve as MRs `closed` alvo (a de maior `iid` por repositório); sem nenhuma → `fatia.sem-mr-fechada` (409, nova); mesma regra de 404 sem papel e 403 `acesso.papel-insuficiente`; flag `Features:P2` desligado → 404.
- `ExecutorDeAcaoBot.ExecutarReabrirAsync` passa a ser o despacho de `TipoAcaoBot.Reabrir`, reaproveitando `ReabrirMergeRequestAsync` (já aberta confirma sem escrever; `merged` → `gitlab.mr-nao-esta-fechada`; resposta que não volta aberta falha). Depois de reaberta, comenta com marcador `<!-- esteira-acao:<chave> -->` e o nome do humano neutralizado (mesmo texto fixo em toda Ação), melhor-esforço: se o comentário falhar, só log. Erros e retry são os da P2b.
- `DecisaoErros.HaDecisaoEmAndamento` passa a contar `Reabrir`. `ConclusaoDaAcaoBot` descarta o instantâneo ao confirmar/falhar, como nas outras; **não** dispara `preview-destroy` para `reabrir`.
- **Reexecutar** de Ação `reabrir` `falhou`: mesmas regras da P2b com a exceção de que a MR precisa estar **fechada** (Fatia em correção) em vez de aberta (`fatia.sem-mr-fechada`); operação `DecidirFatia`; recria a do front `cancelada` dependendo da nova.
- **Painel e gaveta:** `acoes` ganha `podeReabrir` (`{ pode, motivo }`: `papel`, `sem-mr-fechada`, `decisao-em-andamento`); `decisao` ganha o valor `reabrindo`; `podeReexecutar` da Ação `reabrir` segue a regra acima. `emAndamento` conta `Reabrir`.
- **Rota:** `POST /api/v1/aplicacoes/{id}/fatias/{codigo}/reabrir`, 202 com as Ações criadas (`AcoesPedidasDto`). Contrato OpenAPI atualizado.
- **Concorrência:** os caminhos de escrita da fatia são a criação da Ação `reabrir` (handler) e o Reexecutar de `reabrir`; ambos pela trava por Fatia e pela chave de idempotência única (`ChaveIdempotencia`), como Aprovar/Reprovar. Os critérios 8 e 9 cobrem.

## Frontend
Mesma feature `features/fatias/`, só sob `data.feature: 'P2'`.
- **Gaveta, Ações:** botão **Reabrir MR** ao lado de Aprovar/Reprovar, visível só com a Fatia em correção e `podeReabrir.pode`; sem permissão fica desativado com o motivo no `title`. Um clique abre uma confirmação simples ("Reabrir a MR de `<Fatia>`?", Confirmar/Cancelar, sem campo de texto); confirmar chama a rota, mostra o 202 como estado ("reabrindo") e recarrega a lista uma vez (sem tempo real, T1).
- **Linha:** `decisao = reabrindo` mostra "reabrindo a MR"; `decisao = falhou` de uma Ação `reabrir` continua apontando a Reexecutar na gaveta (P2b).
- **Reexecutar** já existe; a Ação `reabrir` entra na lista e herda o botão pelo `podeReexecutar`. Rótulo do tipo no histórico da gaveta: "Reabrir MR".
- Erros de negócio (`fatia.sem-mr-fechada`, `fatia.decisao-em-andamento`, `gitlab.indisponivel`, `gitlab.merge-recusado` na Ação do `aprovar`) aparecem no aviso da gaveta com o texto da API; texto da API como texto, nunca `innerHTML`.
- **Preview:** a sessão falsa do `/fatias` ganha uma Fatia em correção com `podeReabrir` e uma com Ação `reabrir` em andamento, tipadas pelos tipos gerados (`generate:api-types` depois da API).

## Infra
N/A. O token do bot já tem escopo `api` e Maintainer (P2b, `docs/mudancas-infra.md`, item 2); reabrir e mergear usam o mesmo token. `Features__P2` continua desligado até o humano ligar, depois do smoke manual da P2b.

## Critérios (EARS)
1. Quando uma Ação `aprovar` é executada, o consumer deve mergear mandando o `sha` da cabeça lido na mesma leitura que conferiu a pipeline `success`, sem squash e sem apagar a branch de origem.
2. Se o GitLab recusar o merge porque a cabeça da MR já não é o `sha` enviado (409), o consumer deve falhar a Ação com `gitlab.merge-recusado` sem tentar de novo e sem mergear.
3. Se a MR aberta chega sem `sha` de cabeça, o consumer deve falhar a Ação com `gitlab.ci-nao-verde` sem chamar o merge.
4. Quando uma pessoa com a operação `DecidirFatia` pede **Reabrir** de uma Fatia em correção, a Esteira deve criar uma Ação `reabrir` `pedida` por repositório com MR fechada (API primeiro, o front dependendo dela), auditar sem texto e publicar `AcaoBotPedida` na mesma transação, respondendo 202.
5. Se a Fatia não está em correção (sem MR fechada para reabrir), a Esteira deve recusar o Reabrir (`fatia.sem-mr-fechada`, 409); sem papel na Aplicação, 404; com papel mas sem a operação, 403 `acesso.papel-insuficiente`; com `Features:P2` ausente ou desligado, 404.
6. Quando uma Ação `reabrir` é executada com a MR `closed`, o consumer deve reabri-la, levar a Ação a `confirmada` e comentar na MR com o nome do humano neutralizado; se o comentário falhar, a Ação continua `confirmada` e só o log registra.
7. Quando uma Ação `reabrir` encontra a MR já aberta, o consumer deve confirmá-la sem escrever; se encontra a MR `merged`, deve falhá-la (`gitlab.mr-nao-esta-fechada`).
8. Quando o mesmo Reabrir chega duas vezes, de forma sequencial ou simultânea, a Esteira deve criar uma só Ação por MR e devolver o estado da primeira, nunca 500.
9. Enquanto uma Ação `reabrir`, `aprovar` ou `reprovar` da Fatia estiver `pedida` ou `executando`, a Esteira deve recusar novo Reabrir, Aprovar, Reprovar ou Reexecutar de decisão (`fatia.decisao-em-andamento`, 409).
10. Enquanto a Ação `reabrir` da API de uma Fatia `api + frontend` não estiver `confirmada`, o consumer não deve executar a do front; se a da API falhar, a do front fica `cancelada` e não escreve nada.
11. Quando uma Ação `reabrir` falhou e é a última do tipo na MR, com a Fatia ainda em correção, a Esteira deve aceitar o Reexecutar (tentativa + 1, `ReexecucaoDeAcaoId`, 202; recria a do front cancelada); fora dessas condições deve recusar (`acao.nao-reexecutavel` ou `fatia.sem-mr-fechada`).
12. Quando a gaveta é pedida, a Esteira deve devolver `podeReabrir` com o motivo da recusa (`papel`, `sem-mr-fechada`, `decisao-em-andamento`) e `decisao = reabrindo` enquanto há `reabrir` viva.
13. Quando a Ação `reabrir` é confirmada ou falha, a Esteira deve descartar o instantâneo da Aplicação, e não deve disparar `preview-destroy`.
14. Enquanto a Fatia está em correção e `Features:P2` está ligado, o front deve mostrar **Reabrir MR** na gaveta, desativado com o motivo no `title` quando `podeReabrir.pode` é falso; com o flag desligado não deve mostrar o botão.
15. Quando o humano confirma o Reabrir, o front deve chamar a rota uma vez, mostrar o 202 como "reabrindo" e atualizar a lista; recusado com erro de negócio, deve mostrar o texto da API no aviso da gaveta, sem oferecer nova decisão enquanto `decisao` ≠ `nenhuma`.
16. O valor de nenhum token, o texto de comentário e o nome do humano sem neutralização não podem aparecer em log, erro ou auditoria da Ação `reabrir`.

## Testes
Todo teste leva a marca `P2c` (`docs/agents/orchestration.md`, "Marca da fatia nos testes"). Nenhum teste chama o GitLab de verdade.
- **Domain/Application** (xUnit, NSubstitute para `IGitLab`): executor `aprovar` com `sha` (1–3), executor `reabrir` (6, 7, 10), handler Reabrir e `PreparadorDeDecisao` em tabela por estado da Fatia, papel e MR (4, 5, 9), Reexecutar de `reabrir` (11), `RevisaoDaFatia` com `podeReabrir`, `decisao = reabrindo` (12), descarte do instantâneo sem `preview-destroy` (13), sem texto em log/auditoria (16). `IGitLabLeituraEEscritaDaAcaoTests` atualizado para a assinatura nova.
- **AcL** (`HttpMessageHandler` falso): `PUT /merge` com `sha`, `squash=false`, `should_remove_source_branch=false`; 409 → `gitlab.merge-recusado` (2).
- **Integração** (Testcontainers + PostgreSQL, outbox, GitLab falso): mensagem → consumer → estado da Ação ponta a ponta; **duas chamadas simultâneas de Reabrir** com barreira dão uma só Ação (8); a do front espera a da API (10); migration inexistente (a suíte de migrations segue verde).
- **API** (sessão simulada, `IGitLab` falso): 202, 404, 403, 409 e flag desligado da rota (5); contrato OpenAPI da rota, de `podeReabrir` e de `reabrindo`.
- **Frontend** (Vitest + Testing Library): botão, confirmação, desativado com motivo, flag desligado, erro de negócio, linha com "reabrindo a MR" (14, 15).
- **E2E** (Playwright, API simulada, tag `@P2c`): MOR abre a gaveta de uma Fatia em correção, clica Reabrir MR, confirma e vê a Ação em andamento; Membro vê o botão desativado com o motivo; axe-core sem violação AA na gaveta e na confirmação.

## Checklist de entrega (fora dos critérios)
- [ ] `esteira-api/docs/PENDENCIAS.md`: marcar `- [x]` "Merge preso ao `sha` da cabeça" e "Rota e botão de reabrir a MR".
- [ ] **Smoke manual** na próxima passada da P2b: Aprovar com commit empurrado entre a leitura e o merge (deve falhar com `gitlab.merge-recusado`) e Reprovar → Reabrir pela Esteira.
- [ ] `docs/agents/orchestration.md` ("Fechar a fatia"/Entrega): citar que a Esteira também reabre a MR reprovada, se o texto ainda disser que só o `/implement-task` reabre.
