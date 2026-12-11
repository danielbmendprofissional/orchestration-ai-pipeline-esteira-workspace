# 07 — Versão `X.Y.Z` e rótulo: número na reserva da produção, tipo da mudança editável e job `rotulo`

risco: alto   <!-- o bot passa a disparar o processo `rotulo`, que cria a tag de versão protegida no GitLab; coluna e índice único novos no banco; número de versão sem repetição sob concorrência -->
base: workspace@f19434f · esteira-api@2987662 · 2026-12-11
flag: sim   <!-- `Features:E4b`: desligado, a Esteira se comporta como na E4 (nenhum número é gravado, nenhum `rotulo` é disparado, rotas novas respondem 404). Só vale com `Features:E4` ligado -->
preview: N/A   <!-- só API; a tela (versão calculada ao confirmar, escolha do tipo, estado do rótulo e Reaplicar) é a fatia E4c, que ganha esse trecho -->

## Contexto necessário
- CONTEXT-MAP.md (Fluxo, Etapa, Artefato, Ambiente, Ocupação, Ação do bot, Publicador, Atalho)
- docs/adr/0018-trunk-based-e-artefato-por-sha.md (a versão é só um rótulo no mesmo Artefato), 0021-esteira-autoridade-do-processo.md ("Versão": `X.Y.Z` sem "v"), 0023-etapas-do-fluxo.md (seções "Versão" e "PRD"), 0010-acoes-do-bot.md (outbox, "aplicar o rótulo de versão"), 0013-contrato-da-pipeline.md, 0025-refinamentos-nomes-fatia-sem-flag-e-travas.md, 0003-erros.md
- docs/agents/padrao-api.md (erros, permissões, identificadores, flags) · esteira-api/CLAUDE.md
- `template-ci/docs/contrato-pipeline-v2.md` (processo `rotulo`: `ARTEFATO_SHA`, `PIPELINE_VERSION`, campo `versao` do `esteira-abrir`) e `template-ci/common/controlar-pipeline.yml` (bloco `rotulo`) · `template-ci/image/image.yml` (a tag git já existente em outro commit é erro)
- specs/feature/entrega/01-entrega-e-fluxo.md (`Fluxo.Versao` nulo até esta fatia) · 05-aprovacoes-e-atalho.md (`ConfirmadaEm`, "vez do Publicador") · 06-orquestracao-do-fluxo.md (reserva da produção, fila, Ação do bot, `esteira-abrir`, webhook)
- esteira-api/docs/PENDENCIAS.md · esteira-api/docs/pendencias-e4-review.md

## Pré-requisito de execução
Nenhum novo: o processo `rotulo` já existe no `template-ci` (`main`). Vale o da E4 (item 3 do template, configuração por Destino) para qualquer disparo real, e `Features:E4` ligado. Nada nesta fatia altera o `template-ci`.

## Ideia
A E4 deixa o Fluxo em produção, mas sem número: `Fluxo.Versao` é sempre nulo. A E4b faz o número `X.Y.Z` nascer, gravá-lo no Fluxo e pedir ao bot que o aplique ao Artefato (imagem `:X.Y.Z` e tag git no mesmo commit), como a ADR-0023 define.

Decisões desta fatia (as ADRs não as fecham; grill de 2026-12-11):
- **O número nasce quando o Fluxo reserva a produção**, na mesma transação da reserva: no clique de Confirmar, se a produção está livre; ao ser promovido, se esperou na fila. Assim o número sai da maior versão já gravada **naquele instante**, a reserva (índice único por Projeto×Ambiente) já serializa os Fluxos do Projeto, e quem esperou na fila não fica com número velho. Fluxo que desiste antes de reservar a produção (Superado, reprovado, cancelado antes de confirmar) não gasta número. Depois de gravado o número **não muda e não se reaproveita**, mesmo com deploy `falhou`, Reexecutar ou rollback (E6).
- **Cálculo.** "Maior versão do Projeto" = o maior `X.Y.Z` (comparação numérica por componente, não por texto) entre os `Fluxo.Versao` do Projeto, inclusive de Fluxos revertidos ou com deploy falho. **Projeto sem nenhuma versão: a primeira é sempre `1.0.0`**, qualquer que seja o tipo. Depois: minor soma 1 no Y e zera o Z; major soma 1 no X e zera Y e Z. A versão é por Projeto (API e front têm numerações independentes). Hotfix soma 1 no Z: a função já aceita o incremento de patch, mas o valor `patch` do `TipoMudanca` e o Fluxo de hotfix são da **E3c**.
- **Tipo da mudança editável antes de confirmar.** O Publicador (ou MOR) corrige o tipo (minor ↔ major) enquanto o Fluxo não foi confirmado para produção, vendo a versão prevista; depois de confirmado ou de ter número, o tipo trava.
- **`rotulo` é pós-produção e não é Etapa.** Quando a Etapa `prd` fica `concluido`, uma Ação do bot `rotular` (outbox, mesma transação da Etapa) dispara a pipeline `PIPELINE_PROCESS=rotulo` com `ARTEFATO_SHA` (o SHA do Fluxo), `PIPELINE_VERSION`, `ENTREGA_ID` e `FLUXO_ID`, sobre a tag `fluxo/<id>`. O job do template cria a imagem `:X.Y.Z` e a tag git. Falha do rótulo **não** reabre a produção, não muda a Etapa `prd` nem a Entrega.
- **Rótulo falho.** O consumer repete a Ação como as outras (retry e depois `falhou`); o resultado do job vem do webhook da pipeline do `rotulo`. Esgotado ou falho, a leitura mostra o rótulo `falhou` e o Publicador ou MOR **reaplica** por uma rota nova (auditada, tentativa + 1). Tag `X.Y.Z` já existente em **outro** commit é recusada pelo template e cai no mesmo caminho; reaplicar não resolve, e isso vira pendência do humano.
- **A Esteira não escreve a tag.** Quem cria a tag é o job `rotulo` do template, com o token do bot do grupo; a Esteira só dispara o processo e confere o `esteira-abrir`.

Fica de **fora** (e em qual fatia entra):
- **Tela** da versão calculada na confirmação, escolha do tipo, estado do rótulo e Reaplicar: **E4c**.
- Hotfix (patch, `TipoMudanca.Patch`, Entrega de hotfix): **E3c**. Cancelamento, rollback e a regra de "versão revertida fica no histórico": **E6** (aqui já vale que o número nunca é reaproveitado). Liberação e flags: **E7**. Notas: **E5**. `pg_dump` identificado pela versão: **X4**.
- Apagar a tag temporária `fluxo/<id>` depois do rótulo: processo `limpeza` do template (não é desta fatia).
- Projetos da própria Esteira (`ESTEIRA_FALLBACK=true`) seguem fora do esquema (ADR-0025): nenhuma versão, nenhum disparo.

## Dados
Migration (schema `esteira`), expand-only:

| Tabela / campo | Regras |
|---|---|
| `Fluxo.Versao` (já existe, nulo) | passa a ser preenchida **uma vez**, na reserva da produção, no formato `X.Y.Z` (inteiros sem zeros à esquerda, sem "v"); nunca volta a nulo nem muda |
| Índice único **filtrado** `Fluxo(ProjetoId, Versao)` onde `Versao` não é nulo | defesa final contra dois Fluxos do mesmo Projeto com o mesmo número |
| `Fluxo.RotuladoEm` (nulo) | preenchido pelo webhook quando a pipeline do `rotulo` termina em `success` |
| `Fluxo.RotuloFalhouEm` (nulo) | preenchido quando a pipeline do `rotulo` termina em `failed`/`canceled`; volta a nulo ao Reaplicar |
| `Fluxo.TentativasDeRotulo` (int, padrão 0) | sobe a cada Reaplicar; compõe a chave da Ação |
| `AcaoBot` | `TipoAcaoBot` ganha `Rotular` (Ação do Fluxo, ambiente `producao`); chave `<app>:<fluxo>:rotular:production:<tentativa>` |

`TipoMudanca` não muda (`minor`, `major`). O estado do rótulo é **calculado, nunca gravado**: `nao-aplicavel` (sem número ainda ou `Features:E4b` desligado), `pendente` (tem número, a `prd` ainda não concluiu), `aplicando` (Ação `pedida`/`executando`, ou pipeline criada sem resultado), `aplicado` (`RotuladoEm`), `falhou` (Ação `falhou` ou `RotuloFalhouEm`).

## Backend
`Esteira.Domain/Entregas` (`VersaoPublicada`, regras do Fluxo), `Esteira.Application/Entregas/Orquestracao` (atribuição na reserva, `AlterarTipoDaMudanca`, `ReaplicarRotulo`), `Esteira.Application/Entregas/Pipeline` (`rotulo` no `esteira-abrir`), `Esteira.Application/Fatias/Decisoes` (executor da Ação `rotular`), `Esteira.Application/Eventos` (webhook), `Esteira.Data` (coluna, índice, migration), `Esteira.Api/Controllers` (`EntregasController`). **Não reusar** `VersaoAplicacaoValueObject` (é a versão major `vN` da Aplicação, outro conceito); criar `VersaoPublicada`.

**`VersaoPublicada`** (value object, `X.Y.Z`): `Criar(string)` recusa `v` na frente, zeros à esquerda, negativos e formato diferente de três inteiros (`versao.invalida`); ordem total por (X, Y, Z); `Proxima(TipoMudanca tipo, VersaoPublicada? maior)` (sem `maior` → `1.0.0`; minor, major) e `ProximaPatch(maior)` (usada só pela E3c).

**Atribuição na reserva.** Todo caminho que **reserva a produção** para um Fluxo chama `AtribuirVersaoAsync` na mesma transação: (a) `AoConfirmarProducaoAsync` com a produção livre; (b) `PromoverProximoAsync(Producao)` ao liberar a ocupação; (c) o Atalho (`fluxo` em production), que passa por (a). Ela lê as versões do Projeto (`IRepositorioDeEntregas.ListarVersoesDoProjetoAsync(projetoId)`, só `Versao` não nula), calcula `Proxima(fluxo.TipoMudanca, maior)` e chama `FluxoEntity.AtribuirVersao` (recusa se já tem número). Fluxo que vai para a fila **não** recebe número. Violação do índice único = corrida perdida: `409 pipeline.conflito-de-gravacao`, nunca `500`.

**Alterar o tipo.** `PUT /api/v1/entregas/{entregaId}/fluxos/{fluxoId}/tipo-da-mudanca` `{tipo: "minor"|"major"}` (sessão, `Features:E4b`). Só Publicador ou MOR (`OperacaoAplicacao.AlterarTipoDaMudanca`); só com a Entrega aberta, o Fluxo vivo, a Etapa `prd` ainda **não confirmada** (`ConfirmadaEm` nulo) e `Versao` nula; senão `409 fluxo.tipo-travado`. Valor fora do enum → `400`. Auditoria (X1) com o tipo antes e depois e o nome de quem alterou. Mesmo tipo = sucesso sem gravar nem auditar.

**Pedir o rótulo.** Quando a Etapa `prd` vira `concluido` (caminho do webhook da E4, na **mesma** gravação que libera a ocupação) e o Fluxo tem `Versao` e `RotuladoEm` nulo, grava a Ação `rotular` (tentativa = `TentativasDeRotulo`). Idempotente pela chave: reentrega do webhook não cria segunda Ação.

**Executor da Ação `rotular`** (mesmo padrão da E4: `pedida → executando → confirmada | falhou`, retry, idempotente por chave): recria a tag `fluxo/<id>` se não existir (idempotente, mesmo SHA; em outro SHA → `gitlab.tag-ja-existe`), cria o trigger token do bot, relê o Fluxo no banco (Superado ou já `RotuladoEm` → confirma sem disparar) e cria a pipeline por trigger com `PIPELINE_PROCESS=rotulo`, `ARTEFATO_SHA`, `PIPELINE_VERSION`, `ENTREGA_ID`, `FLUXO_ID` (sem `PIPELINE_ENV`). Grava o `PipelineId` na Ação; se a Ação já tem `PipelineId`, confirma sem disparar de novo. `acao-bot.sem-trigger-token` e falhas do GitLab seguem as regras de erro transitório × definitivo da E4. **Confirmada** significa "pipeline criada", não "tag criada".

**`esteira-abrir` com `process=rotulo`** (hoje `pipeline.processo-nao-suportado`): `env` vazio; exige Entrega e Fluxo do Projeto do token (`pipeline.sem-entrega-aberta` como hoje), Fluxo não Superado (`pipeline.fluxo-superado`), `sha` igual ao do Fluxo (`pipeline.sha-diferente`), Fluxo **com** `Versao` (senão `409 pipeline.sem-versao`), `versao` do corpo igual à gravada (`409 pipeline.versao-diferente`) e Etapa `prd` `concluido` (`409 pipeline.producao-nao-concluida`). Resposta `200` mínima (`feature_flags` vazio, sem `destinos`). **Não** muda Etapa, ocupação, Deploy nem Artefato. Idempotente (o mesmo corpo duas vezes responde `200`).

**Webhook (T1) ganha:** pipeline cujo id é o `PipelineId` de uma Ação `rotular` do Fluxo: `success` → `RotuladoEm`; `failed`/`canceled` → `RotuloFalhouEm`. Nunca mexe na Etapa `prd`, na ocupação nem no estado da Entrega. Evento `EntregaAtualizada` (T1) depois do commit; falha do tempo real nunca desfaz a gravação.

**Reaplicar.** `POST /api/v1/entregas/{entregaId}/fluxos/{fluxoId}/rotulo/reaplicar` (sessão, `Features:E4b`). Só Publicador ou MOR (`OperacaoAplicacao.ReaplicarRotulo`); só com o rótulo `falhou` (Ação `falhou` ou `RotuloFalhouEm`), `Versao` presente, `prd` `concluido`; senão `409 rotulo.reaplicacao-invalida`. Sobe `TentativasDeRotulo`, zera `RotuloFalhouEm`, grava a Ação nova (a falha antiga fica no histórico). Trava de segundo clique como a do Reexecutar da E4 (`Orquestracao:PrazoDaReexecucaoMinutos`). Auditoria (X1).

**Leitura da Entrega** (`GET /api/v1/entregas/{id}`, com `Features:E4b`) ganha por Fluxo `versao: { numero, prevista, previstaProvisoria, rotulo: { estado, aplicadoEm } }` e em `permissoes` `podeAlterarTipo`, `podeReaplicarRotulo`, calculadas pelas mesmas regras das rotas (um predicado só, para a tela não mostrar botão que a rota recusa). `numero` é nulo até a reserva; `prevista` é a versão que o Fluxo receberia **agora** (nula quando já tem número, no Projeto da própria Esteira ou com o flag desligado); `previstaProvisoria` é verdadeiro enquanto a produção está ocupada por outro Fluxo (o número pode mudar até a reserva).

**Permissões.** Entrega inexistente e pessoa sem papel respondem o mesmo `404`; papel sem a ação, `403`; MOR em todas. Auditoria na mesma transação, categoria da E4 (a pendência da E4 sobre `Orquestracao` × `Entrega` vale aqui também).

Concorrência: reserva da produção com atribuição de número (dois Fluxos do mesmo Projeto); promoção do primeiro da fila × confirmação de outro; Alterar tipo × Confirmar (a mesma `Etapa prd`: o token da Etapa decide); Reaplicar × webhook de sucesso/falha do `rotulo`; duas chamadas de Reaplicar; `esteira-abrir` do `rotulo` × webhook; webhook de reentrega da `prd` × pedido da Ação `rotular`. Todos os caminhos de escrita estão listados no critério de corrida abaixo.

## Frontend
N/A — a tela é a fatia E4c (que ganha o trecho da versão, do tipo e do Reaplicar). A API devolve tudo em `versao` e `permissoes`.

## Infra
N/A. O processo `rotulo` já está no `template-ci`; o token do bot do grupo precisa do escopo que ele usa (já previsto na E4).

## Critérios (EARS)
1. Quando um Fluxo reserva a produção (clique de Confirmar com a produção livre, ou promoção da fila, ou Atalho) e o Projeto não tem nenhuma versão gravada, a Esteira deve gravar `Versao = 1.0.0` no Fluxo, na mesma transação da reserva, qualquer que seja o `TipoMudanca`.
2. Quando um Fluxo reserva a produção e o Projeto já tem versões, a Esteira deve gravar a maior versão do Projeto (comparação numérica por componente, incluindo Fluxos revertidos ou com deploy falho) somada por `TipoMudanca`: minor → `X.Y+1.0`; major → `X+1.0.0`.
3. Enquanto um Fluxo está na fila da produção, a Esteira não deve gravar número nele; ao ser promovido, deve calcular o número sobre as versões gravadas **naquele momento** (outro Fluxo do Projeto que publicou enquanto ele esperava já conta).
4. Se o Fluxo já tem `Versao`, a Esteira não deve alterá-la nem recalculá-la (Reexecutar, deploy `falhou`, nova reserva); e um Fluxo que não reservou a produção (Superado, reprovado, cancelado antes de confirmar) não deve ter número gravado.
5. Quando o Publicador ou o MOR chama `PUT .../tipo-da-mudanca` num Fluxo ainda não confirmado e sem número, a Esteira deve gravar o novo tipo e auditar o antes e o depois com o nome dele; com o tipo igual ao atual, deve responder sucesso sem gravar.
6. Se o Fluxo já foi confirmado para produção ou já tem `Versao`, a Esteira deve recusar a troca de tipo com `409 fluxo.tipo-travado`; se a pessoa não tem o papel, `403`; se a Entrega não existe ou a pessoa não a enxerga, `404`; tipo fora de `minor`/`major`, `400`.
7. Quando a Entrega é lida com `Features:E4b`, a Esteira deve devolver por Fluxo `versao.numero` (nulo até a reserva), `versao.prevista` (a que o Fluxo receberia agora; nula se já tem número, no Projeto da própria Esteira ou com o flag desligado) e `versao.previstaProvisoria` (verdadeiro enquanto a produção está ocupada por outro Fluxo), mais `permissoes.podeAlterarTipo` e `podeReaplicarRotulo` pelas mesmas regras das rotas.
8. Quando a Etapa `prd` de um Fluxo com `Versao` fica `concluido`, a Esteira deve gravar uma Ação `rotular`, na mesma gravação da Etapa; reentrega do webhook da `prd` não deve criar segunda Ação.
9. Quando a Ação `rotular` é executada, o bot deve criar (ou reutilizar, se aponta o mesmo SHA) a tag `fluxo/<id>` e criar a pipeline por trigger com `PIPELINE_PROCESS=rotulo`, `ARTEFATO_SHA`, `PIPELINE_VERSION`, `ENTREGA_ID` e `FLUXO_ID`; uma reentrega da Ação não deve criar segunda pipeline, e Fluxo Superado ou já rotulado deve confirmar a Ação sem disparar.
10. Quando o `esteira-abrir` recebe `process=rotulo` para um Fluxo com `Versao` igual à do corpo, `sha` igual ao do Fluxo e Etapa `prd` `concluido`, a Esteira deve responder `200` sem mudar Etapa, ocupação, Deploy nem Artefato, e deve responder `200` também ao mesmo corpo repetido.
11. Se o `esteira-abrir` de `rotulo` chega com `versao` diferente da gravada (`pipeline.versao-diferente`), com Fluxo sem número (`pipeline.sem-versao`), com `prd` não concluída (`pipeline.producao-nao-concluida`), com `sha` diferente (`pipeline.sha-diferente`) ou para Fluxo Superado (`pipeline.fluxo-superado`), a Esteira deve recusar com `409` e esse código.
12. Quando o webhook informa o fim da pipeline do `rotulo`, a Esteira deve gravar `RotuladoEm` em `success` ou `RotuloFalhouEm` em `failed`/`canceled`, sem alterar a Etapa `prd`, a ocupação nem o estado da Entrega.
13. Se o disparo do `rotulo` falha (sem trigger token, GitLab fora, tag em outro SHA) até esgotar as tentativas, ou o webhook informa falha, a Esteira deve mostrar `versao.rotulo.estado = falhou` e manter a produção e a Entrega como estão.
14. Quando o Publicador ou o MOR chama `POST .../rotulo/reaplicar` com o rótulo `falhou`, a Esteira deve gravar uma Ação `rotular` nova (tentativa + 1), limpar `RotuloFalhouEm` e auditar com o nome dele; fora desse estado, `409 rotulo.reaplicacao-invalida`; sem papel, `403`; Entrega inexistente ou invisível, `404`; segundo clique dentro do prazo, `409`.
15. Quando o Fluxo é lido, a Esteira deve calcular `versao.rotulo.estado` (`nao-aplicavel`, `pendente`, `aplicando`, `aplicado`, `falhou`) sem gravá-lo, e `aplicadoEm` igual a `RotuladoEm`.
16. Enquanto `Features:E4b` (ou `Features:E4`) está desligado, a Esteira deve se comportar como na E4: nenhum número gravado, nenhuma Ação `rotular`, `esteira-abrir` de `rotulo` recusado com `pipeline.processo-nao-suportado`, rotas novas com `404` e leitura sem os campos novos.
17. Se um Projeto da própria Esteira (`ESTEIRA_FALLBACK=true`) está na Entrega, a Esteira não deve gravar número nem Ação `rotular` para ele.
18. Se duas requisições simultâneas competem (dois Fluxos do mesmo Projeto reservando a produção; promoção da fila × confirmação de outro; Alterar tipo × Confirmar; Reaplicar × webhook do `rotulo`; duas chamadas de Reaplicar; `esteira-abrir` do `rotulo` × webhook; reentrega da `prd` × pedido da Ação `rotular`), a Esteira deve aceitar uma e recusar ou enfileirar a outra (`409`, `ambiente.ocupado`, fila ou `pipeline.conflito-de-gravacao`), nunca `500` e nunca dois Fluxos do mesmo Projeto com o mesmo número.

## Testes
Marca `E4b` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio (xUnit):** `VersaoPublicada` (formato, ordem numérica `1.10.0 > 1.9.0`, primeira `1.0.0`, minor, major, patch) (1, 2); `Fluxo.AtribuirVersao` uma vez só e `AlterarTipoDaMudanca` travada (4–6); estado calculado do rótulo (15).
- **Aplicação:** atribuição na reserva pelos três caminhos (confirmar livre, promoção da fila, Atalho) e Fluxo na fila sem número (1–4); Alterar tipo com papéis e travas (5, 6); pedir a Ação `rotular` (8); `esteira-abrir` de `rotulo`, aceitos e recusados (10, 11); webhook (12); Reaplicar (13, 14); flag desligado e Projeto da própria Esteira (16, 17); predicado único de `podeAlterarTipo`/`podeReaplicarRotulo` (7).
- **Consumer/AcL (integração com GitLab falso):** executor de `rotular` com reentrega idempotente, tag existente em outro SHA, sem trigger token, GitLab fora, Fluxo Superado e já rotulado (9, 13).
- **Integração (PostgreSQL real, RabbitMQ real):** migração expand-only; índice único filtrado `ProjetoId+Versao`; corridas com barreira nas duas chamadas de cada par do critério 18; webhook do `rotulo` sem mexer na Etapa nem na ocupação (12); contrato OpenAPI das rotas e da leitura (7, 15).
- **API (HTTP):** `400`/`403`/`404`/`409` das rotas novas e flag desligado (6, 14, 16).
