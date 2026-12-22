# 07 — Dívida técnica da API (X6)

risco: alto   <!-- toca o que libera o Aprovar (status do CI da MR) e a permissão exibida do Reexecutar. Sem migração e sem dependência nova -->
base: workspace@ff1b8c9 · esteira-api@319b541 · 2026-12-22
flag: não   <!-- só correção, refatoração e teste; o que mexe na orquestração continua atrás de `Features:E4` -->

## Contexto necessário

- `CONTEXT-MAP.md` (Fatia, Fluxo, Etapa, Ação do bot, Atalho, Superado).
- `docs/adr/0010-acoes-do-bot.md`, `docs/adr/0023-etapas-do-fluxo.md`, `docs/adr/0025-refinamentos-nomes-fatia-sem-flag-e-travas.md`.
- `specs/feature/entrega/06-orquestracao-do-fluxo.md` e `specs/feature/entrega/18-painel-de-indicadores.md`.
- `esteira-api/docs/pendencias-e4-review.md`, `esteira-api/docs/pendencias-x2.md`, `esteira-api/docs/PENDENCIAS.md` ("Da E1c", "Da E3c").

## Ideia

Fecha as pendências da API que sobraram das reviews da E4 e da X2, o teste que está vermelho na `main`, os testes intermitentes e um defeito que impede o Aprovar da Fatia contra o GitLab real (a listagem de MRs não traz o status do CI).

Decisões desta spec:

- A auditoria da orquestração continua na categoria `Entrega`; corrige-se o texto da spec da E4.
- O Projeto da própria Esteira continua reconhecido pelo nome do repositório (`ProjetoEntity.EhDaPropriaEsteira`); corrige-se o texto da spec da E4.
- Os SHAs verdes da abertura da Entrega passam a ser lidos em paralelo; a transação e o lock da Aplicação não mudam.

**Fora:**

- Credenciais de dev no `appsettings.Development.json`: já saíram do arquivo (contrato da infra); só resta riscar o item em `ai-ops/PENDENCIAS.md`, pelo humano.
- `template-ci#2`; tela da E4c (feita); categoria `Orquestracao`; Projeto da própria Esteira por flag no cadastro.
- Limitações aceitas em `pendencias-e4-review.md` e a confirmação do 404 do `cancel` num GitLab real (ficam como pendência).
- Cartão "Aguardando você" ignora o filtro de Aplicação (decisão da spec da X2).
- Citação que ainda notifica no comentário do bot (X5); webhook no lugar da consulta do `abrir-review`.

## Dados

N/A (sem migração).

## Backend

- **CI da MR:** `GitLabHttp.ListarMergeRequestsAsync` (`src/Esteira.AcL/GitLab/GitLabHttp.cs:173`) lê `head_pipeline` da listagem, que o GitLab não devolve. Preencher o status das MRs abertas com a leitura de cada uma (`GET merge_requests/:iid`).
- **Cancelar pipeline:** `ExecutorDeAcaoBot.ExecutarCancelarPipelineAsync` apaga a tag do Fluxo não vivo também quando o cancelamento falha, e registra em `Warning` o erro definitivo quando o transitório vence.
- **Pedido de cancelamento:** `ConclusaoDaAcaoBot.PedirCancelamentoDaPipelineAsync` só engole a violação do índice da chave de idempotência da Ação (`ConstraintName`); `IUnitOfWork.Descartar` solta só a mensagem de outbox da Ação descartada.
- **Código de erro:** um só para Projeto não encontrado no GitLab (`gitlab.projeto-nao-encontrado`).
- **Reexecutar:** um predicado único para a rota (`OrquestradorDoFluxo.ReexecutarAsync`) e a leitura (`PermissoesDoFluxo.PodeReexecutar`), com a trava de segundo clique e a regra do Projeto da própria Esteira.
- **Gaveta da Fatia:** as Ações de Fluxo (`comentar-atalho` e as quatro de Fluxo) saem da lista de Ações de review.
- **Abertura:** `AbrirEntregaCommand` pede os SHAs verdes ao GitLab em paralelo (só o HTTP; nenhuma leitura de banco em paralelo).
- **Painel:** a regra de `DefinicoesDoPainel` (`Vale`, `EhPublicacao`, `HorasDa`, `Vigentes`) vai para `Esteira.Domain`; a Application fica com a consulta. Sem mudança de resultado.
- **Própria Esteira:** `EhDaPropriaEsteira` deixa de depender de `EndsWith` por cultura e continua traduzível para SQL.
- **Testes:** `EntregaHttpTests.OpenApi` passa a esperar `hotfix`; estabilizar `AbrirReviewIntegracaoTests.Concorrente_cria_uma_so`, `AbrirReviewIntegracaoTests.Sequencial_nao_duplica` e `LeitorDeDivergenciaDeFlagE7Tests.AbreResolveEFicaIncompleta`, achando a causa (sem `Skip` nem repetição automática). Em 2026-12-22 a suíte completa rodou uma vez com 4483 de 4484 verdes (só o `OpenApi` falhou); os três intermitentes passaram. Se a causa de um deles não se reproduzir, a entrega registra o que foi tentado e mantém a pendência.
- **Concorrência:** escrita nova nenhuma; o caminho `PedirCancelamentoDaPipelineAsync` ganha o critério 5.

## Frontend

N/A.

## Infra

Em `docs/mudancas-infra.md` (workspace), registrar as chaves `Orquestracao:ReaproveitarArtefatoNoQa` (padrão `false`), `Orquestracao:PrazoDaReexecucaoMinutos` (15) e `Orquestracao:IntervaloDaReconciliacaoSegundos` (300). No mesmo commit de docs: os dois textos da spec da E4.

## Critérios (EARS)

1. Quando a Esteira lista as MRs de um Projeto, ela deve informar em cada MR aberta o status do CI lido do GitLab, mesmo que a listagem não o traga, para o Aprovar e a gaveta verem `success` quando o CI está verde.
2. Se a leitura do status do CI de uma MR falha, a Esteira deve tratar essa MR como sem CI verde, sem derrubar a listagem.
3. Quando o cancelamento da pipeline de um Fluxo Superado ou cancelado falha (transitório ou definitivo) ou a pipeline já não existe, a Esteira deve apagar a tag `fluxo/<id>` mesmo assim; a tag de Fluxo vivo nunca é apagada.
4. Quando um erro transitório prevalece sobre um definitivo no cancelamento, a Esteira deve registrar o definitivo em `Warning` antes do retry.
5. Se duas execuções simultâneas pedirem o cancelamento da mesma pipeline pelo `PedirCancelamentoDaPipelineAsync`, a Esteira deve gravar uma Ação e uma mensagem de outbox e deixar a outra seguir sem erro; violação de qualquer outro índice deve subir como erro.
6. Quando o pedido repetido de cancelamento é descartado, a Esteira deve manter as demais mensagens de outbox pendentes do mesmo contexto.
7. A Esteira deve responder `gitlab.projeto-nao-encontrado`, e nenhum outro código, quando o Projeto não é encontrado no GitLab.
8. Enquanto a rota Reexecutar fosse recusar uma Etapa (trava de segundo clique ou Projeto da própria Esteira), a leitura da Entrega deve devolver `podeReexecutar` falso.
9. A gaveta de review da Fatia não deve listar Ações de Fluxo.
10. Quando a Entrega com mais de um Projeto é aberta, a Esteira deve pedir os SHAs verdes em paralelo, mantendo os códigos de recusa atuais (`entrega.main-vermelha` e os do GitLab) e sem gravar nada na recusa.
11. A regra de negócio do painel de indicadores deve morar em `Esteira.Domain`, e o painel deve devolver os mesmos números de antes.
12. A regra do Projeto da própria Esteira deve comparar de forma ordinal, dando o mesmo resultado em memória e em SQL, inclusive com caractere ignorável por cultura no caminho.
13. Quando a suíte completa da API roda três vezes seguidas, ela deve passar nas três.

## Testes

Todos com a marca `[Trait("Fatia", "X6")]` (os já existentes que só mudam mantêm a marca de origem).

- **Unitário (Application/Domain):** 3, 4, 6 (executor com fakes), 8 (predicado), 9, 11, 12.
- **Adaptador (HTTP falso):** 1, 2, 7.
- **Integração (PostgreSQL real):** 5 (duas chamadas com barreira e outbox real), 10, 11 (os testes da X2 seguem verdes), 12 (SQL).
- **Suíte:** 13, rodada três vezes na entrega.
