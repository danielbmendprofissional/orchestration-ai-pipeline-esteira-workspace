# 06 — Orquestração do Fluxo pelo bot: deploy por Fluxo, ocupação e fila, Superado

risco: alto   <!-- o bot passa a disparar pipelines de deploy (qa, hml, produção) e criar tags no GitLab; ocupação de Ambiente por índice único; migração de banco -->
base: workspace@c1a2706 · esteira-api@0500efd · esteira-frontend@a928819 · 2026-12-01
flag: sim   <!-- `Features:E4`: desligado, a Esteira se comporta como na E3 (nada é disparado sozinho, nada entra em fila). Ligado, as decisões da E3 e a abertura da Entrega disparam o bot -->
preview: N/A   <!-- só API; a tela do Em fila, Superado, Substituir e Reexecutar é a fatia E4c, a propor no mapa -->

## Contexto necessário
- CONTEXT-MAP.md (Fluxo, Etapa, Artefato, Ambiente, Destino, Deploy, Em fila, Superado, Ocupação, Ação do bot)
- docs/adr/0008-esteira-decide-e-orquestra.md, 0009-agregados-e-ocupacao-do-ambiente.md, 0010-acoes-do-bot.md, 0013-contrato-da-pipeline.md, 0018-trunk-based-e-artefato-por-sha.md, 0021-esteira-autoridade-do-processo.md ("Vários Fluxos ao mesmo tempo, e ocupação"), 0022-fatias-aprovadas-e-fluxo-por-selecao.md, 0023-etapas-do-fluxo.md ("Estados"), 0025-refinamentos-nomes-fatia-sem-flag-e-travas.md ("Qual SHA o Fluxo usa", "Entrega superada no qa", "Smoke e DAST"), 0003-erros.md, 0026-flags-da-esteira-ligados-por-padrao.md
- docs/agents/padrao-api.md (erros, permissões, identificadores, flags) · esteira-api/CLAUDE.md
- docs/mudancas-template.md (itens 1 e 3) · `template-ci/docs/contrato-pipeline-v2.md` (variáveis do trigger, `esteira-abrir`, tag `fluxo/<id>`)
- specs/feature/entrega/01-entrega-e-fluxo.md (`esteira-abrir`, ocupação, Entrega) · 02-tela-da-entrega.md (Etapas, estado da Entrega) · 05-aprovacoes-e-atalho.md (`ConfirmadaEm`, Atalho, "vez do Publicador") · specs/feature/tempo-real/01-webhook-e-sse.md (webhook de pipeline) · specs/feature/painel/03-acoes-do-bot-na-mr.md (Ação do bot, outbox, consumer)
- esteira-api/docs/PENDENCIAS.md

## Pré-requisito de execução
O `/implement-task` desta fatia só começa com o **item 3 do template** (configuração por Destino e child pipeline dinâmico) feito: issue no `template-ci`, aberta por `/issue-ai` com o sim do humano e marcada `bloqueia:esteira`. A spec e os tickets podem existir antes. Nada nesta fatia altera o `template-ci`.

## Ideia
Até a E3 a Esteira **decide** (abre a Entrega, grava aprovações), mas ninguém **executa**: o `esteira-abrir` só reage a uma pipeline que alguém disparou. A E4 liga o bot: a Esteira escolhe o SHA, cria a tag `fluxo/<id>`, dispara a pipeline do Fluxo no `qa`, promove para `hml` e produção depois das decisões humanas, e cuida de quem espera o quê (ocupação, fila, Superado).

Decisões desta fatia (as ADRs e o glossário não as fecham):
- **Abertura da Entrega dispara o Fluxo.** Para cada Fluxo da Entrega, uma Ação do bot `disparar-fluxo` (outbox, ADR-0010): escolhe o SHA da **pipeline mais recente da `main`, de qualquer origem** (push, agendamento ou manual), **só se ela está verde**, grava a tag `fluxo/<id>` nele e cria a pipeline por trigger com `PIPELINE_PROCESS=fluxo`, `PIPELINE_ENV=qa`, `ENTREGA_ID`, `FLUXO_ID`, `FLUXO_SHA`. Se a pipeline mais recente da `main` **falhou ou ainda está rodando** (ou não existe nenhuma verde), a abertura da Entrega é **recusada** (ADR-0025), antes de gravar a Entrega: um verde antigo atrás de um commit vermelho **não** serve. *(Decidido no grill de 2026-12-02, Q1.)*
- **O SHA do Fluxo é escolhido uma vez, na abertura, e nunca muda**, inclusive no Atalho: quem quer código mais novo abre outra Entrega. O Atalho só publica o SHA gravado e, se a pipeline do `qa` ainda roda, a cancela. *(Q7.)*
- **Projeto parado trava a abertura.** Se algum Fluxo do Projeto está com Etapa `falhou` ou `bloqueada` no `hml` ou na produção, a abertura de Entrega nova **que toque aquele Projeto** é recusada (`409 entrega.projeto-com-fluxo-parado`), dizendo qual Fluxo está parado e quem pode destravar (Reexecutar, Atalho; Rollback na E6). **Hotfix continua permitido.** O aviso por e-mail é da E3b. *(Q5.)*
- **Aprovar o `qa` dispara a promoção para `hml`; confirmar a produção dispara a promoção para produção** (`PIPELINE_PROCESS=promocao`, `ARTEFATO_SHA` = o SHA do Fluxo). **Com o Atalho** (qa e hml `pulada`, nenhum Artefato ainda), confirmar a produção dispara `fluxo` em `production` com `ATALHO_POR` e `ATALHO_MOTIVO`: o Artefato nasce ali.
- **Ocupação reservada pela Esteira ao decidir disparar**, não pelo `esteira-abrir`: ele encontra a reserva do próprio Fluxo e segue (idempotente, E1). Assim a pipeline nunca é disparada para um Ambiente que outro Fluxo ocupa. `qa` não tem ocupação.
- **Fila no `hml` e na produção:** quem chega com o Ambiente ocupado entra na **fila** (FIFO por Projeto×Ambiente) e o Fluxo aparece **Em fila**. Quando a ocupação é liberada, o primeiro da fila é promovido na mesma transação (reserva + Ação do bot). **Substituir** (só `hml`): o botão fica na faixa de um Fluxo **Em fila**; o Fluxo clicado **fura a fila** e entra, e o ocupante vira **Superado** (pipeline cancelada, Fatias pela regra abaixo). Só Publicador ou MOR, com **motivo obrigatório** gravado na auditoria; a tela confirma mostrando quem será Superado. Na produção **não há** Substituir. *(Q6.)*
- **Quando a ocupação é liberada:** `hml`, quando a Etapa `hml` fica `reprovada`/`pulada`, ou quando o Fluxo reserva a produção, ou é Superado; produção, quando a Etapa `prd` fica `concluido` ou o Fluxo é Superado. `falhou` e `bloqueada` **mantêm** a ocupação nos dois Ambientes (o humano reexecuta, usa o Atalho ou, na E6, o Rollback): na produção a falha pode ter deixado o ambiente pela metade. *(Q4.)*
- **Superado no `qa` (por Fluxo, do mesmo Projeto):** quando o `esteira-abrir` registra o Artefato de um Fluxo novo no `qa`, os Fluxos mais velhos do Projeto cuja Etapa `qa` ainda **não foi aprovada** (`nao-iniciado`, `executando`, `aguardando-aprovacao`, `bloqueada`, `falhou`) ficam **Superados**; o bot cancela a pipeline deles (`CancelarPipelineAsync`) e apaga a tag `fluxo/<id>`. Fluxo com o `qa` já `concluido`/`pulada` **segue**. A **Entrega** vira Superada, encerrada e com as Fatias voltando a Prontas para Entrega, **só quando todos os Fluxos dela estão Superados**; enquanto sobrar um Fluxo vivo, a Entrega continua. A Entrega pode seguir com a API dela enquanto o front foi assumido por outra Entrega. **Fatia `api + frontend`:** fica em Entrega enquanto a Entrega viver; no fim, só vira **Liberada** se **todos** os Fluxos dela chegaram à produção, senão volta a Pronta para Entrega com a marca "vinha de uma Entrega superada" e gera os dois Fluxos de novo numa Entrega nova. *(Confirmado no grill de 2026-12-02, Q2 e Q3.)*
- **Flag da Fatia superada no qa** (ADR-0025, "aqui ou na E7"): **decidido aqui, sem job `flag`.** O `esteira-abrir` do qa devolve `feature_flags` como **estado completo do Ambiente**; o Artefato novo só lista as Fatias dele, e flag ausente conta como desligado: o deploy seguinte já desliga as das Fatias superadas. **Até esse deploy o flag segue ligado no `qa`, e isso precisa ficar claro ao humano:** a leitura da Entrega devolve, por Fatia de Fluxo Superado, `flagLigadoNoQaAteOProximoDeploy` (a tela é a E4c). *(Q8.)* O job `flag` (ligar/desligar sob demanda) continua sendo da E7.
- **Reexecutar** uma Etapa `falhou` (qa/hml: Aprovador técnico; prd: Publicador; MOR em todas): nova Ação do bot, com a ocupação do Ambiente mantida e o mesmo SHA. **Falha de infra, servidor ou serviço externo não refaz a imagem:** se há **evidência de que a imagem foi construída** (Etapa `qa` do Fluxo em `aguardando-aprovacao`/`concluido`, ou algum Deploy do `qa` `concluido`; o SHA gravado na abertura **não** é prova), o Reexecutar **reaproveita** a imagem (processo `promocao` com `ARTEFATO_SHA`); só reconstrói (processo `fluxo`) quando não há essa evidência (o build falhou, ou o Atalho publica sem ter passado pelo `qa`) ou quando o humano pede **"Reexecutar reconstruindo a imagem"** (`reconstruir: true`; Aprovador técnico ou MOR; auditado). O reaproveitamento no `qa` exige que o `promocao` do template aceite `PIPELINE_ENV=qa`; até lá fica atrás da chave `Orquestracao:ReaproveitarArtefatoNoQa` (desligada) e o `qa` reconstrói, limitação registrada na MR; `hml` e produção já reaproveitam. *(Q9 e Q10.)*
- **Registro de Deploy por Destino:** uma linha por Etapa×Destino, criada pelo `esteira-abrir` (a lista de Destinos já vem na resposta, E1) e atualizada pelo webhook da pipeline filha (`source_pipeline`). O estado da **Etapa** continua vindo da pipeline mãe (a pipeline mãe espera a filha, `strategy: depend`); o Deploy existe para a tela mostrar e reexecutar **por Destino** (a tela é a E4c).
- **Atalho na MR** (adiado pela E3): ao usar o Atalho, uma Ação `comentar-atalho` posta na MR de cada Fatia do Fluxo o nome de quem ordenou, o motivo e o nome de quem usou (ADR-0021).
- **Hotfix:** o `fluxo` de uma Entrega de hotfix (E3c) usa o mesmo caminho; a E4 não trata Entrega de hotfix de modo especial.

Fica de **fora** (e em qual fatia entra):
- **Tela** do Em fila, Superado, ocupação visível, Substituir, Reexecutar e Deploy por Destino: fatia **E4c** (api já devolve os dados; **a propor no mapa**).
- Versão `X.Y.Z`, tag e job `rotulo`: **E4b**. Cancelamento, rollback, Projeto "em rollback": **E6**. Liberação e job `flag`: **E7**. Notas: **E5**.
- Painel de indicadores (X2) e disponibilidade (O1). Aprovação de hml/prd pelo e-mail: E3b.
- Projetos da própria Esteira (rodam com `ESTEIRA_FALLBACK=true`; a Esteira os reconhece pelo nome do repositório, `esteira-api`/`esteira-frontend`) seguem fora do esquema (ADR-0025): nenhum disparo.

## Dados
Migration (schema `esteira`), expand-only:

| Tabela / campo | Regras |
|---|---|
| `Fluxo.SuperadoEm` (nulo), `Fluxo.SuperadoPorFluxoId` (nulo) | preenchidos quando o Fluxo é Superado; nunca volta |
| `FilaAmbiente` | `ProjetoId`, `Ambiente` (`hml`/`producao`), `FluxoId`, `EntrouEm`; índice único `FluxoId+Ambiente` (um Fluxo entra uma vez); ordem FIFO por `EntrouEm`, `Id` |
| `Deploy` | `EtapaFluxoId`, `Destino` (nome), `Ordem`, `Estado` (`executando`/`concluido`/`falhou`/`cancelado`), `PipelineGitLabId` (filha, nulo), `AtualizadoEm`; índice único `EtapaFluxoId+Destino` |
| `AcaoBot` | `TipoAcaoBot` ganha `DispararFluxo`, `Promover`, `Reexecutar`, `CancelarPipeline`, `ComentarAtalho`; a chave de idempotência inclui Fluxo e Ambiente (ex.: `<app>:<fluxo>:disparar-fluxo:<ambiente>:<tentativa>`); `FatiaCodigo` pode ser nulo nos tipos de Fluxo (coluna passa a nula) |
| `Etapa.TentativasDeDisparo` (int, padrão 0) | sobe a cada Reexecutar; compõe a chave da Ação |

`EstadoDoFluxo` (calculado, nunca gravado): `superado` (`SuperadoEm` preenchido) e `em-fila` (existe linha em `FilaAmbiente`) entram acima do estado já derivado das Etapas; `EstadoDaEntrega` ganha `Superada` (todos os Fluxos Superados), o que encerra a Entrega (`SituacaoEntrega.Encerrada`) e devolve as Fatias a Prontas para Entrega.

## Backend
`Esteira.Domain/Entregas` (Fluxo, Fila, Deploy, regra de Superado e de promoção), `Esteira.Application/Entregas/Orquestracao` (handlers e `IOrquestradorDoFluxo`), `Esteira.Application/Interfaces/Integracoes` (porta do GitLab), `Esteira.AcL` (adaptador), `Esteira.Data` (tabelas e migration), `Esteira.Api/Controllers` (`EntregasController`), `Esteira.Messaging` (consumer das Ações novas).

**Porta do GitLab** (`IGitLab`, ADR-0010): `ObterUltimoShaVerdeAsync(grupo, projetoId, "main")` (a pipeline **mais recente da `main`, de qualquer origem**; só devolve o SHA se ela está `success`; `failed`, em andamento ou inexistente → erro `entrega.main-vermelha`), `CriarTagAsync(grupo, projetoId, nome, sha)` e `ApagarTagAsync` (idempotentes: criar tag que já aponta para o mesmo SHA e apagar tag que não existe são sucesso; tag existente em outro SHA → `gitlab.tag-ja-existe`), reaproveitando `CriarPipelinePorTriggerAsync` e `CancelarPipelineAsync`. Nenhuma escrita no GitLab fora da Ação do bot.

**Abertura da Entrega (E1, com `Features:E4`).** Antes de gravar, `ObterUltimoShaVerdeAsync` de cada Projeto tocado; sem verde ou pipeline da `main` vermelha → `409 entrega.main-vermelha`, nada gravado. O SHA escolhido já vai na Ação `disparar-fluxo` (que cria a tag `fluxo/<fluxoPublicId>`, cria a pipeline por trigger e grava o `PipelineGitLabId` retornado como progresso da Ação) e é gravado no Fluxo pelo `esteira-abrir`, como hoje. As Ações são gravadas **na mesma transação** da Entrega (outbox).

**`IOrquestradorDoFluxo`** (serviço de aplicação, chamado dentro da transação de quem decide, nunca do controller):
- `AoAprovarAsync(fluxo, etapa)`: `qa` aprovado → tenta reservar `hml` (`OcupacaoAmbienteEntity.Reservar`); livre → Ação `promover` (`hml`); ocupado → linha em `FilaAmbiente`. `hml` aprovado → a `prd` já foi movida a `aguardando-aprovacao` pela E3; nada a disparar até confirmar.
- `AoConfirmarProducaoAsync(fluxo)`: mesma regra para a produção; Etapas `qa` e `hml` ambas `pulada` (Atalho) → Ação `disparar-fluxo` com `production` e os campos do Atalho; senão `promover` (`production`). Ao reservar a produção, **libera o `hml`** do Fluxo e promove o primeiro da fila do `hml`.
- `AoLiberarAsync(projeto, ambiente)`: apaga a reserva, promove o primeiro da `FilaAmbiente` (reserva + Ação) na mesma transação.
- `AoSuperarAsync(projeto, novoFluxo)`: para cada Fluxo elegível (regra acima): `SuperadoEm`, Ação `cancelar-pipeline` (se a Etapa tem `PipelineGitLabId`) e apagar a tag, libera ocupação e tira da fila; recalcula a Entrega (`Superada` quando todos).
- `Substituir`: `POST /api/v1/entregas/{entregaId}/fluxos/{fluxoId}/substituir` `{motivo}` (do Fluxo **na fila**): o ocupante do `hml` é Superado e este Fluxo entra. Só Publicador ou MOR; Fluxo que não está na fila do `hml` → `409 fluxo.nao-esta-na-fila`.

**`esteira-abrir` (E1) ganha:** (a) em `fluxo` `qa`, chama `AoSuperarAsync`; (b) cria/atualiza as linhas de `Deploy` por Destino da resposta; (c) em `promocao`, a reserva do próprio Fluxo é encontrada e **não** vira `ambiente.ocupado`; Fluxo `superado` recebe `409 pipeline.fluxo-superado`.

**Webhook (T1) ganha:** evento de pipeline filha (`source_pipeline`) atualiza o `Deploy` do Destino (`success` → `concluido`, `failed` → `falhou`, `canceled` → `cancelado`); estado terminal da Etapa `prd` (`concluido`) chama `AoLiberarAsync(producao)`; `hml`/`prd` `falhou` não libera.

**Rotas (front, sessão, `Features:E4`).** Sob `api/v1/entregas/{entregaId}/fluxos/{fluxoId}`: `POST substituir` (acima) · `POST etapas/{qa|hml|prd}/reexecutar` `{reconstruir?: bool}` (Etapa `falhou`; incrementa `TentativasDeDisparo`, Ação `reexecutar`; fora disso `409 etapa.reexecucao-invalida`). A leitura da Entrega ganha por Fluxo `estado` (`superado`, `em-fila`), `posicaoNaFila`, `ocupadoPor` (Fluxo que ocupa o Ambiente esperado), `superadoPor`, por Etapa `deploys[]` (Destino, estado) e em `permissoes` `podeSubstituir`, `podeReexecutar`, calculadas pelas mesmas regras das rotas.

**Permissões.** `OperacaoAplicacao.Substituir` (Publicador) e `Reexecutar` (Aprovador técnico em qa/hml, Publicador em prd); MOR em todas. Autorização parte da Aplicação da Entrega do registro: Entrega inexistente e pessoa sem papel respondem o mesmo `404`; papel sem a ação, `403`.

**Auditoria (X1)** na mesma transação, categoria `Entrega`: disparo, promoção, entrada e saída da fila, Superado, Substituir, Reexecutar, com o Fluxo e o Ambiente. Depois do commit, evento `EntregaAtualizada` (T1) por Etapa/Fluxo mudado; falha do tempo real nunca desfaz a decisão.

**Consumer das Ações novas.** Mesmo padrão da P2: `pedida → executando → confirmada | falhou`, retry, **idempotente por chave**. `disparar-fluxo` e `promover` são idempotentes por `ChaveIdempotencia` (reentrega não cria segunda pipeline: se a Ação já tem `PipelineId`, confirma sem disparar de novo). Falha de disparo vira Etapa `falhou` com `CodigoFalha = acao-bot.falhou` e a ocupação **mantida**; a Ação falhada se repete por Reexecutar. Trigger token do projeto: o do bot do grupo (A1/P2); projeto sem trigger token → `acao-bot.sem-trigger-token`.

Concorrência: reserva de `hml`/produção e entrada na fila (índice único `ProjetoId+Ambiente` na ocupação e `FluxoId+Ambiente` na fila); Superado de um Fluxo × aprovar/confirmar/Atalho/Reexecutar da mesma Etapa (token da Etapa, E1b); dois Fluxos novos chegando ao `qa` ao mesmo tempo (cada um supera o outro?: o de **maior `Id` de Fluxo** vence, o outro vira Superado); duas liberações promovendo o mesmo primeiro da fila; Substituir × liberação normal. Todos os caminhos de escrita listados abaixo no critério de corrida: reserva de ocupação, fila, Superado, Substituir, Reexecutar, `esteira-abrir` e webhook.

## Frontend
N/A — a tela é a fatia E4c. A API devolve tudo em `permissoes` e nos campos novos da leitura da Entrega.

## Infra
N/A. Pré-requisito: item 3 do template-ci (ver "Pré-requisito de execução").

## Critérios (EARS)
1. Quando uma Entrega é aberta com `Features:E4` ligado e a `main` do Projeto tem pipeline verde, a Esteira deve gravar uma Ação do bot `disparar-fluxo` por Fluxo, na mesma transação da Entrega, com o último SHA verde da `main`.
2. Se a pipeline mais recente da `main` do Projeto, de qualquer origem, não está verde (falhou, ainda roda ou não há nenhuma), mesmo que exista um verde mais antigo, a Esteira deve recusar a abertura da Entrega com `409 entrega.main-vermelha`, sem gravar Entrega, Fluxo nem Ação.
3. Quando a Ação `disparar-fluxo` é executada, o bot deve criar (ou reutilizar, se já aponta para o mesmo SHA) a tag `fluxo/<id>` e criar uma pipeline por trigger com `PIPELINE_PROCESS=fluxo`, `PIPELINE_ENV=qa`, `ENTREGA_ID`, `FLUXO_ID` e `FLUXO_SHA`; uma reentrega da mesma Ação não deve criar segunda pipeline.
4. Se o disparo falha (tag em outro SHA, sem trigger token, GitLab fora), a Esteira deve levar a Etapa a `falhou` com `acao-bot.falhou`, manter a ocupação e registrar o código na Ação.
5. Quando o Aprovador técnico aprova o `qa` e o `hml` do Projeto está livre, a Esteira deve reservar o `hml` para o Fluxo e gravar a Ação `promover` (`promocao`, `hml`, `ARTEFATO_SHA` do Fluxo) na mesma transação.
6. Quando o Publicador confirma a produção com o Artefato já construído, a Esteira deve reservar a produção, liberar o `hml` do Fluxo e gravar a Ação `promover` (`promocao`, `production`).
7. Quando o Publicador confirma a produção e `qa` e `hml` estão `pulada` (Atalho), a Esteira deve gravar a Ação `disparar-fluxo` em `production` com `ATALHO_POR` e `ATALHO_MOTIVO` (e não `promover`).
8. Quando o `hml` ou a produção está ocupado por outro Fluxo do mesmo Projeto, a Esteira deve pôr o Fluxo na fila daquele Ambiente, sem gravar Ação, e a leitura deve mostrar o Fluxo `em-fila` com a posição.
9. Quando a ocupação do `hml` ou da produção é liberada, a Esteira deve promover o primeiro Fluxo da fila (reserva e Ação) na mesma transação; fila vazia, só libera.
10. Enquanto a Etapa do Fluxo está `falhou` ou `bloqueada`, a Esteira deve manter a ocupação do Ambiente; quando a Etapa fica `reprovada` ou `pulada`, ou o Fluxo é Superado, ou o `prd` fica `concluido`, deve liberar (o `hml` também ao reservar a produção).
11. Quando o `esteira-abrir` de `fluxo` em `qa` registra o Artefato de um Fluxo novo, a Esteira deve tornar **Superados** os Fluxos mais velhos do mesmo Projeto cuja Etapa `qa` ainda não foi aprovada, gravar `SuperadoEm` e `SuperadoPorFluxoId`, cancelar a pipeline deles e apagar a tag `fluxo/<id>`; Fluxo com `qa` `concluido` ou `pulada` não deve ser afetado.
12. Quando todos os Fluxos de uma Entrega estão Superados, a Esteira deve encerrá-la como `Superada` e devolver as Fatias a Prontas para Entrega; enquanto restar um Fluxo vivo, a Entrega não deve encerrar.
13. Quando o `esteira-abrir` do qa devolve `feature_flags`, a Esteira deve listar só as Fatias do Fluxo corrente, de modo que o deploy desligue as Fatias dos Fluxos Superados (flag ausente conta como desligado).
14. Quando o Publicador ou o MOR chama Substituir num Fluxo na fila do `hml`, a Esteira deve tornar o Fluxo ocupante Superado, reservar o `hml` para o Fluxo da fila e gravar a Ação `promover`; sem papel, `403`; fora da fila do `hml`, `409 fluxo.nao-esta-na-fila`.
15. Quando a pessoa com o papel chama Reexecutar numa Etapa `falhou`, a Esteira deve gravar uma Ação `reexecutar` nova (tentativa +1, mesma ocupação) e levar a Etapa a `executando` pelo `esteira-abrir` da nova pipeline; Etapa em outro estado → `409 etapa.reexecucao-invalida`.
16. Quando o `esteira-abrir` recebe `promocao` para um Fluxo que já tem a reserva do Ambiente, a Esteira deve aceitar (idempotente); para um Fluxo `superado`, recusar com `409 pipeline.fluxo-superado`; para um Ambiente reservado por **outro** Fluxo, manter `ambiente.ocupado`.
17. Quando o `esteira-abrir` informa os Destinos do Ambiente, a Esteira deve manter uma linha de Deploy por Etapa×Destino, e o webhook da pipeline filha deve atualizar o estado dela (`concluido`, `falhou`, `cancelado`) sem mudar o estado da Etapa, que continua vindo da pipeline mãe.
18. Quando o Atalho é usado, a Esteira deve gravar uma Ação `comentar-atalho` por Fatia do Fluxo, que posta na MR da Fatia o nome de quem usou o Atalho, o nome de quem ordenou e o motivo (nome do humano no texto, ADR-0021).
19. Se duas requisições simultâneas competem pelo mesmo Ambiente (dois Fluxos reservando `hml` ou produção; duas liberações promovendo o primeiro da fila; Substituir × liberação; dois Fluxos novos chegando ao `qa`; Superado × aprovar/confirmar/Atalho/Reexecutar da mesma Etapa; `esteira-abrir` × webhook), a Esteira deve aceitar uma e recusar ou enfileirar a outra (`409`, `ambiente.ocupado` ou fila), nunca `500` e nunca duas reservas.
20. Enquanto `Features:E4` está desligado, a Esteira deve se comportar como na E3: nenhuma Ação de Fluxo é gravada, nada entra em fila nem é Superado, e as rotas novas respondem `404`.
21. Quando a Entrega é lida, a Esteira deve devolver por Fluxo `estado` (`em-fila`, `superado`), `posicaoNaFila`, `ocupadoPor`, `superadoPor`, `permissoes.podeSubstituir` e `podeReexecutar` e, por Etapa, os Deploys por Destino, calculados pelas mesmas regras das rotas.
22. Se um Projeto da própria Esteira (rodam com `ESTEIRA_FALLBACK=true`; a Esteira os reconhece pelo nome do repositório, `esteira-api`/`esteira-frontend`) está na Entrega, a Esteira não deve gravar nenhuma Ação de Fluxo para ele.
23. Enquanto um Projeto tem Fluxo com Etapa `falhou` ou `bloqueada` no `hml` ou na produção, a Esteira deve recusar a abertura de Entrega nova que o toque com `409 entrega.projeto-com-fluxo-parado`, informando o Fluxo parado e quem pode destravá-lo, sem gravar nada; a abertura de hotfix deve continuar permitida.
24. Quando Substituir é chamado, a Esteira deve exigir `motivo` (não vazio) e gravá-lo na auditoria com o nome de quem substituiu; sem `motivo`, `400`.
25. Quando o Atalho é usado enquanto a pipeline do `qa` do Fluxo ainda roda, a Esteira deve cancelá-la; o SHA publicado deve ser o gravado na abertura, nunca recalculado.
26. Quando a Entrega é lida, a Esteira deve devolver, por Fatia de Fluxo Superado cujo flag estava ligado no `qa`, `flagLigadoNoQaAteOProximoDeploy: true`, até o deploy seguinte do `qa` desligá-lo.
27. Quando Reexecutar é chamado numa Etapa `falhou` cujo Fluxo tem evidência de imagem construída (qa em `aguardando-aprovacao`/`concluido` ou Deploy do qa `concluido`; o SHA da abertura não conta), a Esteira deve reaproveitar a imagem (processo `promocao`, `ARTEFATO_SHA`) em vez de reconstruí-la; no `qa` isso só vale com `Orquestracao:ReaproveitarArtefatoNoQa` ligada, senão reconstrói. Sem essa evidência, ou com `reconstruir: true` (quem pode Reexecutar a Etapa **e** é Aprovador técnico ou MOR; senão `403`), a Esteira deve disparar o processo `fluxo`, e a auditoria deve registrar qual dos dois foi usado.

## Testes
Marca `E4` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio (xUnit):** regra de Superado elegível e de Entrega Superada (11, 12), transições de ocupação e fila FIFO (8–10), tabela de promoção por Etapa (5–7), liberação (10), `EstadoDoFluxo` (21).
- **Aplicação:** `IOrquestradorDoFluxo` com repositórios e GitLab falsos (1, 5–9, 14, 15, 18), recusas e permissões (2, 14, 15, 16), flag desligado e Projeto fallback (20, 22), `feature_flags` do qa (13).
- **Consumer/AcL (integração com GitLab falso):** `disparar-fluxo`, `promover`, `cancelar-pipeline`, `comentar-atalho` com reentrega idempotente, tag existente em outro SHA e falha de disparo (3, 4, 18).
- **Integração (PostgreSQL real, RabbitMQ real):** migração expand-only; índice único da ocupação e da fila; corridas com barreira nas duas chamadas de cada par do critério 19; webhook de pipeline filha atualizando o Deploy sem mexer na Etapa (17); contrato OpenAPI das rotas e da leitura (21).
- **API (HTTP):** `404`/`403`/`409` das rotas novas, flag desligado (20).
