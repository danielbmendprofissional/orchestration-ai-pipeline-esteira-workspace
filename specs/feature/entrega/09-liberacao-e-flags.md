# 09 — Liberação e flags: ligar o flag em produção, estado por Ambiente, desligar e detecção de divergência

risco: alto   <!-- migração de banco (tabelas novas); o bot dispara pipelines que alteram o ConfigMap e reiniciam pods em produção; o `feature_flags` de produção passa a vir do banco (errar aqui desliga feature que já está no ar); papel novo (Aprovador de negócio) -->
base: workspace@12c9d48 · esteira-api@374f6c4 · esteira-frontend@a8563d4 · 2026-12-15
flag: sim   <!-- `Features:E7`: desligado, a Esteira se comporta como na E5 (produção sobe com tudo desligado, nenhuma Fatia é liberada, as rotas novas respondem 404, o `esteira-abrir` recusa `liberacao` e `flag`). Só vale com `Features:E4` ligado -->
preview: N/A   <!-- só API; a tela da Liberação (gaveta, caixa por Fatia, estado do flag por Ambiente) é a fatia E7c -->

## Contexto necessário
- CONTEXT-MAP.md (Liberação, Feature flag, Fatia, Aguardando liberação, Notas de entrega, Aprovação, Papéis, Ação do bot)
- docs/adr/0019-feature-flags-e-liberacao.md, 0021-esteira-autoridade-do-processo.md, 0023-etapas-do-fluxo.md (Etapas 4 e 5, "Dependência entre Projetos", "Papéis por etapa", "Estados"), 0025-refinamentos-nomes-fatia-sem-flag-e-travas.md ("Fatia sem flag", "Flags", "Smoke e DAST"), 0026-flags-da-esteira-ligados-por-padrao.md (reavaliada aqui: continua valendo), 0010 (Ações do bot), 0003-erros.md
- docs/agents/padrao-api.md (erros, permissões, flags, concorrência) · esteira-api/CLAUDE.md · esteira-api/docs/PENDENCIAS.md ("Flags e Liberação")
- specs/feature/entrega/06-orquestracao-do-fluxo.md (Ação do bot de Fluxo, webhook, `esteira-abrir`) · 07-versao-e-rotulo.md (`AoConcluirProducaoAsync`) · 08-notas-de-entrega.md (travar a edição) · 05-aprovacoes-e-atalho.md (autoaprovação)
- docs/contrato-gate-e-resultado.md · `template-ci/docs/contrato-pipeline-v2.md` (`feature_flags`) · `template-ci/deploy/flags.yml` (job `flag`)

## Pré-requisito de execução
Nenhum no `template-ci`: o job `flag`, o processo `liberacao` (flag → smoke de leitura → ZAP passivo) já existem na `main` dele. O ticket de infra da spec só **confere** duas premissas e, se alguma falhar, abre a issue com `/issue-ai` (`bloqueia:esteira`): (a) smoke e ZAP do `liberacao` em produção são `allow_failure` (só alertam, ADR-0023).

## Ideia
Até a E5 a Esteira leva a Fatia até produção **com o flag desligado**, mas ninguém liga. A E7 fecha a Etapa 5 da ADR-0023: o aprovador de negócio escolhe, na Entrega já publicada, as Fatias que vão para o usuário; a Esteira grava o estado do flag **no banco** (a fonte da verdade, ADR-0025), pede ao bot a pipeline que aplica no cluster (ConfigMap + `rollout restart`) e acompanha o resultado. Também desliga, reaplica e detecta quando o cluster diverge do banco.

Decisões desta fatia (as ADRs e o glossário não as fecham):
- **O estado do flag de produção mora no banco.** `FlagDoAmbiente` guarda, por Projeto e Fatia, se o flag está `ligado` ou `desligado` em produção. `qa` e `hml` continuam derivados do Fluxo (ADR-0023: as Fatias selecionadas ligadas). **O `feature_flags` de produção passa a ser o estado completo do Projeto**, não só o do Fluxo corrente: um deploy novo nunca desliga uma Fatia já liberada de outra Entrega. Fatia do Fluxo corrente sem linha entra `false`; flag ausente continua contando como desligado no código.
- **Liberar é por Entrega publicada, uma vez**: `POST .../liberacao` com a lista de Fatias (pode ser **vazia**: "concluir sem liberar nada", auditado). Depois dela a Entrega fica `Concluída` e as Fatias não selecionadas ficam **Aguardando liberação**; liberá-las depois (sem smoke nem ZAP) e o menu são da **E7b**.
- **Uma pipeline `liberacao` por Projeto** que tenha Fatia selecionada (smoke e ZAP passivo **uma vez para o conjunto**, ADR-0023), como Ação do bot por Fluxo. A ordem entre Projetos é a **dependência entre Projetos do cadastro da Aplicação** (A1: o Projeto que depende de outro espera): a Ação do Projeto dependente só é gravada depois que a do Projeto de que ele depende foi `confirmada`.
- **Trava de dependência (ADR-0023, aqui e não na E7b):** o flag de uma Fatia em um Projeto só liga se, em cada Projeto de que ele depende, a **mesma Fatia** (quando tem Fluxo ali) já está `liberada` ou vai na mesma decisão (aí a ordem acima resolve). A mensagem diz qual Fatia e em qual Projeto liberar. **Desligar** a Fatia de um Projeto de que outro depende, enquanto o dependente está ligado, é recusado. **O Atalho não pula a trava.** A dependência **entre Fatias diferentes** (coluna "Depende de" do mapa) fica para quando a Esteira ler essa coluna (E1a); nesta fatia a trava é por Projeto e pela mesma Fatia.
- **Falha ao aplicar não desfaz o banco.** Pipeline que falha leva a Fatia a `falha-ao-liberar` (o banco guarda a intenção; o cluster pode ter ficado pela metade, o `flag.yml` avisa) e o humano **reexecuta** ou **desliga**. Nada é restaurado sozinho. Smoke ou ZAP que alertam (job laranja, pipeline `success`) **não** são falha: a Fatia fica `liberada` e o alerta aparece na leitura (ADR-0023: nunca reverte sozinho).
- **Fatia sem flag** vira `liberada` sozinha quando todos os Fluxos dela chegam à produção (ADR-0025), sem pipeline, e não entra na seleção.
- **Fatia `api + frontend`** só é selecionável quando os dois Fluxos dela têm a produção `concluida` (ADR-0023); senão `liberacao.fluxos-incompletos`.
- **Notas travam ao liberar** (E5): a Nota de cada Fatia selecionada deixa de ser editável e regenerável na decisão. Publicar as Notas na GitLab Release da tag fica de fora (fatia própria, quando se decidir onde o texto aparece ao usuário).
- **Quem pode:** Liberar e Desligar/Reaplicar são do **Aprovador de negócio** (Desligar e Reaplicar também do **Publicador**, por serem resposta a um alerta); MOR em tudo. Vale a regra de autoaprovação da E3 (quem abriu o Fluxo não libera, exceto o MOR, marcado como autoaprovação e com motivo).
- **Divergência (revisto em 2026-12-28):** a Esteira lê o `features.env` de produção no repositório de deploy pela API de arquivos do GitLab, periodicamente por Projeto, sem pipeline nem Ação (o cluster segue o Git pelo selfHeal do Argo) e compara com o banco. Diferença vira `DivergenciaDeFlag` e alerta; **nunca corrige sozinha**: o humano usa **Reaplicar** (reaplica o estado do banco).
- **ADR-0026 reavaliada:** continua valendo. A própria Esteira fica fora do esquema de Entrega (ADR-0025, `ESTEIRA_FALLBACK=true`, flags por `FEATURE_FLAGS`/`appsettings`), então o controle de flag desta fatia não se aplica a ela; o texto da ADR ganha uma linha dizendo isso.

Fica de **fora** (e em qual fatia entra):
- **Tela** da Liberação (gaveta com Notas, caixa por Fatia, Liberar selecionadas, estado do flag por Ambiente, Desligar e Reaplicar): **E7c**.
- **Aguardando liberação** (menu, liberar depois sem smoke nem ZAP pelo processo `flag`, Excluir): **E7b** (Excluir como Cancelamento: **E6**).
- Trava por **Fatia diferente** ("Depende de" do mapa): **E1a**.
- Publicar as Notas na Release, e-mail de Fatia pronta para liberar: fatias futuras (**E3b** para o e-mail).
- Mudança no `template-ci`: nenhuma (ver "Pré-requisito").

## Dados
Migration (schema `esteira`), expand-only:

| Tabela / campo | Regras |
|---|---|
| `FlagDoAmbiente` | `ProjetoId`, `Ambiente` (só `producao` por ora, `check`), `CodigoFatia`, `Ligado` (bool), `Estado` (`aplicado`/`aplicando`/`falhou`), `AtualizadoEm`, `AtualizadoPorSub`, token de concorrência (`xmin`); índice único `ProjetoId+Ambiente+CodigoFatia` |
| `LiberacaoDaFatia` | `AplicacaoId`, `CodigoFatia`, `EntregaId`, `Estado` (`aguardando`/`liberando`/`liberada`/`falha-ao-liberar`), `SemFlag` (bool), `DecididaEm`, `DecididaPorSub`, `DecididaPorNome`, `Autoaprovacao` (bool) e `MotivoAutoaprovacao`, `LiberadaEm`; índice único `AplicacaoId+CodigoFatia`; nasce `aguardando` (com flag) ou `liberada` (sem flag) quando o último Fluxo da Fatia conclui a produção |
| `Entrega.LiberacaoDecididaEm` (nulo), `LiberacaoDecididaPorSub` | preenchidos uma vez; a segunda decisão é recusada |
| `NotaDeEntrega.TravadaEm` (nulo) | preenchido quando a Fatia é selecionada para liberar; nunca volta |
| `AcaoBot` | `TipoAcaoBot` ganha `Liberar`, `AplicarFlags` (desligar e reaplicar) e `LerFlags`; chave `<app>:<fluxo>:<tipo>:production:<tentativa>`; `Liberar` e `AplicarFlags` carregam a lista de Fatias (`CodigoFatia` nulo, lista no corpo da Ação) |
| `DivergenciaDeFlag` | `ProjetoId`, `Ambiente`, `CodigoFatia`, `Esperado`, `Real` (`ligado`/`desligado`/`ausente`), `DetectadaEm`, `ResolvidaEm` (nulo); no máximo uma aberta por `ProjetoId+Ambiente+CodigoFatia` (índice único filtrado) |

`EstadoEntrega` ganha `PublicadaAguardandoLiberacao` e `Concluida` (calculado, nunca gravado): todos os Fluxos vivos com a `prd` `concluida` e `LiberacaoDecididaEm` nulo → `publicada-aguardando-liberacao` (a vez é do Aprovador de negócio); decidida e nenhuma Fatia selecionada `liberando` ou `falha-ao-liberar` → `concluida` (encerra a Entrega, `SituacaoEntrega.Encerrada`); selecionada `falha-ao-liberar` → `bloqueada-ou-falha`; `liberando` → `em-andamento`. `VezDe` ganha `AprovadorDeNegocio`.

## Backend
`Esteira.Domain/Entregas` (`FlagDoAmbiente`, `LiberacaoDaFatia`, estado da Entrega, trava de dependência), `Esteira.Application/Entregas/Liberacao` (handlers e `IControleDeFlags`), `Esteira.Application/Interfaces/Integracoes` (porta do GitLab), `Esteira.AcL` (adaptador), `Esteira.Data`, `Esteira.Api/Controllers` (`EntregasController`, `FatiasController`), `Esteira.Messaging` (consumer das Ações novas e o leitor periódico).

**Porta do GitLab** (`IGitLab`): `ObterArquivoDoRepositorioAsync(grupo, repositorio, caminho, branch)` (só leitura; 404 = arquivo não existe). Disparar usa o `CriarPipelinePorTriggerAsync` que já existe, com `PIPELINE_PROCESS=liberacao|flag`, `PIPELINE_ENV=production`, `ENTREGA_ID`, `FLUXO_ID` e `ARTEFATO_SHA`.

**`IControleDeFlags`** (chamado dentro da transação de quem decide, nunca do controller):
- `DecidirLiberacaoAsync(entrega, fatias, contexto)`: confere Entrega publicada e ainda não decidida, Fatias com flag e `aguardando` dessa Entrega, Fluxos completos, trava de dependência e papel; grava `Ligado=true` e `Estado=aplicando` em `FlagDoAmbiente`, `LiberacaoDaFatia` `liberando`, trava as Notas, `LiberacaoDecididaEm`, e a Ação `Liberar` do(s) Projeto(s) (a do dependente com `DependeDeAcaoId` na do Projeto de que depende, e só pedida ao consumer quando essa confirma).
- `DesligarAsync(aplicacao, codigoFatia, motivo, contexto)`: Fatia `liberada` ou `falha-ao-liberar`; confere a trava inversa; grava `Ligado=false`, `Estado=aplicando`, `LiberacaoDaFatia` volta a `aguardando`, Ação `AplicarFlags`.
- `ReaplicarAsync(aplicacao, codigoFatia, contexto)`: Ação `AplicarFlags` com o estado atual do banco; Fatia em `falha-ao-liberar` reexecuta a `Liberar` (tentativa +1).
- `AoFimDaPipelineAsync(acao, resultado)` (webhook, T1): `success` → `FlagDoAmbiente.Estado=aplicado`, Fatia `liberada` (ou `aguardando` após desligar) e, se foi `Liberar`, dispara a Ação do Projeto dependente e uma `LerFlags`; `failed`/`canceled` → `Estado=falhou` e Fatia `falha-ao-liberar`. Quando todas as Fatias selecionadas saem de `liberando`, recalcula a Entrega.
- `AoPublicarFatiaAsync(fluxo)` (chamado por `AoConcluirProducaoAsync`): cria `LiberacaoDaFatia` (`aguardando` ou `liberada` sem flag) quando todos os Fluxos da Fatia na Entrega têm a `prd` `concluida`; idempotente.

**`esteira-abrir` (E1) ganha:** `liberacao` e `flag` deixam de ser recusados com `Features:E7` ligada: exigem Fluxo com `prd` `concluida`, SHA igual ao do Fluxo e a Ação correspondente `executando` (sem ela, `pipeline.sem-acao-de-flag`); a resposta traz o `feature_flags` **completo** de produção (todas as linhas do Projeto com `Ligado`, mais as Fatias do Fluxo sem linha como `false`). Em `fluxo`/`promocao` para produção, o `feature_flags` passa a vir do banco do mesmo jeito (critério 3).

**Leitor de divergência** (`Esteira.Messaging`, serviço hospedado): a cada `Flags:IntervaloDeLeituraMinutos` (padrão 15), para cada Projeto com linha em `FlagDoAmbiente` e Fluxo vigente em produção, lê o `features.env` do overlay `production` de cada Destino (`Deploy:Repositorio` e `Deploy:Branch`; o Destino pode sobrepor com `DEPLOY_REPO`, `DEPLOY_BRANCH` e `DEPLOY_OVERLAY_DIR`; pasta padrão `apps/<domínio>/<app>/overlays`), compara cada Fatia (`Features__<código>`) com o banco e abre/resolve `DivergenciaDeFlag`. Leitura que não consegue o estado é registrada no log e tentada de novo, nunca abre divergência.

**Rotas (front, sessão, `Features:E7`).**
- `POST /api/v1/entregas/{entregaId}/liberacao` `{fatias: ["B2","B3"]}` (lista possível vazia): `202` com a leitura da Entrega.
- `POST /api/v1/entregas/{entregaId}/fatias/{codigoFatia}/liberacao/reexecutar`: Fatia `falha-ao-liberar`.
- `POST /api/v1/aplicacoes/{aplicacaoId}/fatias/{codigoFatia}/flag/desligar` `{motivo}` e `.../flag/reaplicar`.
- A leitura da Entrega ganha por Fatia `liberacao` (`estado`, `semFlag`, `decididaPor`, `autoaprovacao`), por Fluxo `flagsDeProducao` (Fatia, `ligado`, `estado`, `divergente`), em `permissoes` `podeLiberar`, `podeDesligar`, `podeReaplicar`, e `vezDe: aprovador-de-negocio`.

**Permissões.** `OperacaoAplicacao.LiberarFatia` (Aprovador de negócio ou MOR) e `AlterarFlag` (Aprovador de negócio, Publicador ou MOR; vale para Desligar e Reaplicar). Autorização parte da Aplicação do registro: inexistente e sem papel respondem o mesmo `404`; papel sem a ação, `403`.

**Auditoria (X1)** na mesma transação, categoria `Liberacao`: decisão (com a lista e a autoaprovação), liga, desliga (com motivo), reaplica, falha e divergência detectada ou resolvida. Depois do commit, evento `EntregaAtualizada` (T1); falha do tempo real nunca desfaz a decisão.

**Concorrência.** Caminhos de escrita: decisão de liberar; desligar; reaplicar; reexecutar; webhook da pipeline; `AoPublicarFatiaAsync`; leitor de divergência; `esteira-abrir`. Índices únicos acima e token em `FlagDoAmbiente`; duas decisões na mesma Entrega ou dois comandos sobre o mesmo flag aceitam um e recusam o outro (`409`), nunca `500`. `Estado=aplicando` recusa novo comando sobre o mesmo flag (`flag.em-aplicacao`).

## Frontend
N/A — a tela é a fatia E7c. A API devolve tudo em `permissoes` e nos campos novos da leitura da Entrega.

## Infra
N/A. Premissas do `template-ci` conferidas em ticket (ver "Pré-requisito de execução"). Parâmetro novo: `Flags:IntervaloDeLeituraMinutos`.

## Critérios (EARS)
1. Quando o último Fluxo de uma Fatia com flag conclui a produção, a Esteira deve criar a `LiberacaoDaFatia` `aguardando`; para Fatia sem flag, deve criá-la `liberada` sem pipeline e sem entrar na seleção; reentrega do webhook não duplica.
2. Enquanto todos os Fluxos vivos de uma Entrega têm a `prd` `concluida` e a Liberação não foi decidida, a Esteira deve mostrar o estado `publicada-aguardando-liberacao` com a vez do Aprovador de negócio.
3. Quando o `esteira-abrir` (ou a leitura de `fluxo`/`promocao` em produção) calcula o `feature_flags` de produção com `Features:E7` ligada, a Esteira deve devolver o estado completo do Projeto vindo do banco (toda Fatia com linha, `true` ou `false`, mais as do Fluxo corrente sem linha como `false`), de modo que um deploy novo não desligue Fatia já liberada; com `Features:E7` desligada, deve devolver tudo `false` como na E5.
4. Quando o Aprovador de negócio (ou MOR) chama Liberar com uma lista de Fatias com flag `aguardando` da Entrega publicada, a Esteira deve, na mesma transação, gravar `FlagDoAmbiente` ligado e `aplicando`, marcar as Fatias `liberando`, travar as Notas delas, gravar `LiberacaoDecididaEm` e a Ação `Liberar` por Projeto, com a do Projeto dependente esperando a do Projeto de que depende.
5. Quando Liberar recebe lista vazia, a Esteira deve registrar a decisão, concluir a Entrega, deixar todas as Fatias `aguardando` e não gravar Ação nem travar Nota.
6. Se a Entrega não está publicada (algum Fluxo vivo sem `prd` `concluida`), a Esteira deve recusar Liberar com `409 liberacao.entrega-nao-publicada`; se já foi decidida, `409 liberacao.ja-decidida`; sem nada gravado.
7. Se a lista traz Fatia que não é `aguardando` dessa Entrega, ou sem flag, a Esteira deve recusar com `422 liberacao.fatia-invalida` e nada gravado; se traz Fatia `api + frontend` com um dos Fluxos ainda fora de produção, `409 liberacao.fluxos-incompletos`.
8. Se o flag de uma Fatia em um Projeto dependeria de a mesma Fatia estar liberada em outro Projeto de que ele depende e ela não está (nem vai na mesma decisão), a Esteira deve recusar com `409 flag.dependencia-nao-liberada`, dizendo qual Fatia e em qual Projeto liberar; o Atalho no Fluxo não muda isso.
9. Quando a Ação `Liberar` é executada, o bot deve criar a pipeline por trigger com `PIPELINE_PROCESS=liberacao`, `PIPELINE_ENV=production`, `ENTREGA_ID`, `FLUXO_ID` e `ARTEFATO_SHA`; reentrega da Ação não cria segunda pipeline; a Ação do Projeto dependente só é pedida depois da confirmação da anterior.
10. Quando o `esteira-abrir` recebe `liberacao` ou `flag` de um Fluxo com `prd` `concluida`, SHA igual ao do Fluxo e Ação correspondente `executando`, a Esteira deve aceitar e devolver o `feature_flags`; sem a Ação, `pipeline.sem-acao-de-flag`; SHA diferente, `pipeline.sha-diferente`; com `Features:E7` desligada, recusar como na E5.
11. Quando a pipeline `liberacao` termina `success` (inclusive com smoke ou ZAP em alerta), a Esteira deve marcar o flag `aplicado`, a Fatia `liberada` e a Entrega `concluida` quando nenhuma selecionada resta `liberando`; o alerta de smoke ou ZAP deve aparecer na leitura sem mudar a Fatia.
12. Se a pipeline `liberacao` termina `failed` ou `canceled`, a Esteira deve marcar a Fatia `falha-ao-liberar` e o flag `falhou`, manter `Ligado=true` no banco, levar a Entrega a `bloqueada-ou-falha` e não restaurar nada sozinha.
13. Quando a pessoa com papel chama Reexecutar numa Fatia `falha-ao-liberar`, a Esteira deve gravar nova Ação `Liberar` (tentativa +1) e voltar a Fatia a `liberando`; em outro estado, `409 liberacao.reexecucao-invalida`.
14. Quando o Aprovador de negócio, o Publicador ou o MOR chama Desligar com `motivo` numa Fatia `liberada` ou `falha-ao-liberar`, a Esteira deve gravar `Ligado=false` e `aplicando`, devolver a Fatia a `aguardando` e gravar a Ação `AplicarFlags`; sem `motivo`, `400`; Fatia não ligada, `409 flag.nao-esta-ligada`.
15. Se Desligar tira o flag de uma Fatia em um Projeto de que outro Projeto depende e a mesma Fatia está ligada nele, a Esteira deve recusar com `409 flag.dependente-ligada`.
16. Quando a pessoa com papel chama Reaplicar, a Esteira deve gravar uma Ação `AplicarFlags` com o estado atual do banco, sem mudar `Ligado`; com o flag `aplicando`, `409 flag.em-aplicacao`.
17. Quando as Notas de uma Fatia são travadas pela decisão, a Esteira deve recusar editar e regenerar com `409 nota.travada`; Notas das Fatias não selecionadas continuam editáveis.
18. Quando o leitor de divergência lê o `features.env` de produção, a Esteira deve comparar com o banco, abrir uma `DivergenciaDeFlag` por Fatia diferente (uma só aberta por Fatia), resolver a que voltou a bater e **nunca** alterar o banco nem o cluster.
19. Se o overlay não é encontrado ou o GitLab está fora, a Esteira deve registrar a leitura como incompleta e tentar de novo na próxima passada, sem abrir nem resolver divergência.
20. Se o Fluxo que liberaria foi aberto por quem decide, a Esteira deve recusar a Liberação com `403` e, para o MOR, aceitar marcando `Autoaprovacao` e exigindo `MotivoAutoaprovacao` (regra da E3).
21. Se duas requisições simultâneas competem (duas decisões na mesma Entrega; Desligar × Reaplicar × Reexecutar no mesmo flag; webhook × comando; leitor × aplicação), a Esteira deve aceitar uma e recusar a outra (`409`), nunca `500` e nunca dois estados para o mesmo flag.
22. Enquanto `Features:E7` está desligada, a Esteira deve se comportar como na E5: nenhuma `LiberacaoDaFatia`, `FlagDoAmbiente`, Ação ou leitura é gravada, as rotas novas respondem `404`, e a leitura da Entrega não traz os campos novos.
23. Se um Projeto da própria Esteira (`ESTEIRA_FALLBACK=true`) está na Entrega, a Esteira não deve gravar Ação de flag para ele.
24. Quando a Entrega é lida, a Esteira deve devolver os campos novos (Fatia `liberacao`, Fluxo `flagsDeProducao` com `divergente`, `permissoes`, `vezDe`), calculados pelas mesmas regras das rotas.

## Testes
Marca `E7` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio (xUnit):** estado da Entrega novo e `VezDe` (2, 5, 11, 12), criação de `LiberacaoDaFatia` (1), `FeatureFlags` de produção com banco (3), trava de dependência nos dois sentidos (8, 15), transições de `FlagDoAmbiente`.
- **Aplicação:** `IControleDeFlags` com repositórios e GitLab falsos (4–8, 11–17, 20), `AoPublicarFatiaAsync` (1), flag desligado e Projeto fallback (22, 23), recusas e permissões (6, 7, 13–16, 20).
- **Consumer/AcL (GitLab falso):** `Liberar`, `AplicarFlags`, `LerFlags` com reentrega idempotente e dependência entre Ações (9); `ListarJobsDaPipelineAsync`/`ObterArtefatoDoJobAsync` (18, 19).
- **Integração (PostgreSQL real, RabbitMQ real):** migração expand-only; índices únicos; corridas com barreira nas duas chamadas de cada par do critério 21; webhook da pipeline filha atualizando flag e Fatia (11, 12); `esteira-abrir` de `liberacao`/`flag` (10); leitor de divergência de ponta a ponta com artefato falso (18, 19); contrato OpenAPI das rotas e da leitura (24).
- **API (HTTP):** `404`/`403`/`409`/`422` das rotas novas, flag desligado (22).
- **Template (conferência, sem teste automatizado):** premissas (a) e (b) do pré-requisito, com o resultado anotado na MR.

## Atualização de 2026-12-30: liberação por Projeto (ADR-0029)

- `POST` de liberar aceita `retidos: [{ fatia, projetoId }]`: os Projetos que ficam para depois. Só o front pode ficar (`liberacao.so-o-front-pode-ficar`).
- Estado novo `liberada-em-parte`. Liberar depois liga só o que falta; não dá para excluir.
- Desligar aceita `projetoId`: desliga só o front e a Fatia volta a `liberada-em-parte`.
