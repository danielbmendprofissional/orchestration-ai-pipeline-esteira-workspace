# 05 — Aprovações do qa, hml e produção, autoaprovação do MOR e Atalho

risco: alto   <!-- decide quem libera cada Etapa e quem pode pular qa/hml (permissão e bypass controlado do processo) e traz migração de banco -->
base: workspace@bce88cf · esteira-api@8fe3cf1 · esteira-frontend@02bb308 · 2026-11-29
flag: sim   <!-- `Features:E3` gateia as ROTAS NOVAS (aprovar, reprovar, confirmar, Atalho) e os botões da tela. Os novos campos da Etapa na leitura da Entrega não têm flag: sem decisão gravada vêm nulos -->
preview: features/entregas — rota `/entregas/:id` (cenários: qa aguardando o Técnico, prd aguardando o Publicador, Etapa reprovada, qa e hml puladas pelo Atalho)

## Contexto necessário
- CONTEXT-MAP.md (Aprovação, Atalho, Etapa, Papéis, Exceção em lote, Entrega, Fluxo)
- docs/adr/0021-esteira-autoridade-do-processo.md (Atalho, permissões do Fluxo), 0023-etapas-do-fluxo.md ("Papéis por etapa", "Estados", autoaprovação do MOR), 0027-hotfix-pedido-e-origem-da-correcao.md (Atalho opcional; quem pediu não aprova), 0003-erros.md, 0004-autenticacao-bff.md, 0026-flags-da-esteira-ligados-por-padrao.md
- docs/agents/padrao-api.md (erros, permissões, identificadores, flags) · docs/agents/padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- docs/design/prototipos/prototipo-entrega.html (função `acoes()`, gaveta `abreAtalho()`, pill de autoaprovação, cenários `hotfix`/`hotfix2`) · docs/design/prototipos/README.md (regras "Atalho", "Autoaprovação") · docs/design/principios.md
- docs/contrato-gate-e-resultado.md (o Atalho também passa pelo gate; `409 pipeline.etapa-anterior-bloqueada`)
- specs/feature/entrega/02-tela-da-entrega.md (Etapas, `EtapaFluxoEntity`, tela) · 03-analises-e-gate.md (Etapa `bloqueada`) · 04-excecoes.md (Exceção em lote, `IReavaliadorDeEtapas`, permissões) · X1 (`auditoria.Registrar`)
- esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md

## Ideia
Hoje a Etapa chega a `aguardando-aprovacao` e fica parada: ninguém aprova. Esta fatia põe os **atos humanos** na Esteira, com o papel certo por etapa (ADR-0023): o **Aprovador técnico** aprova ou reprova o `qa` e o `hml`; o **Publicador** confirma a produção; o **MOR** pode tudo, e quando é ele quem abriu a Entrega a decisão fica marcada como **autoaprovação**, com motivo obrigatório. Quem abriu a Entrega não decide as etapas dela (exceto o MOR). O **Atalho** (ordem superior, ou hotfix quando o Publicador quiser) pula `qa` e `hml` de um Fluxo com o nome de quem ordenou e o motivo, e entrega a produção ao Publicador. O Atalho **não pula o gate de segurança**: o gate de produção segue valendo, e a gaveta oferece a Exceção em lote (E2b) para quem quer aceitar os bloqueantes de antemão.

Decisões desta fatia (as ADRs e o glossário não as fecham):
- **Reprovar** (qa e hml, Aprovador técnico): motivo obrigatório (10–2000), a Etapa vai para o **novo estado `reprovada`**, distinto de `falhou` (falha técnica de deploy/pipeline). A Entrega fica "Bloqueada ou com falha" e a saída é corrigir e abrir nova Entrega (cancelar a Entrega é a E6; reexecutar deploy é a E4). `reprovada` é terminal nesta fatia. Reprovar não tem a restrição de "quem abriu".
- **Aprovar** `qa`/`hml`: `aguardando-aprovacao` → `concluido`. Aprovado o `hml` (ou pulado), a Etapa `prd` vai de `nao-iniciado` a `aguardando-aprovacao`, e a Entrega passa a mostrar "vez do Publicador".
- **Confirmar produção** (Publicador): grava a confirmação na Etapa `prd` (`ConfirmadaEm`) e **não muda o estado**: quem a leva a `executando` continua sendo o `esteira-abrir` (E4 dispara o job). Confirmada e ainda `aguardando-aprovacao`, a Entrega mostra "Em andamento" (esperando o bot), não "vez do Publicador".
- **Quem abriu a Entrega** (`AbertaPorPessoaId`) não aprova `qa`/`hml` nem confirma produção. O **MOR** pode, e a decisão fica com `Autoaprovacao = true` e `motivo` ≥ 10. Para os demais papéis, `403 aprovacao.quem-abriu-nao-decide`.
- **Atalho:** só **Publicador** ou MOR. Vale para um Fluxo; `qa` e `hml` vão a `pulada` (`PuladaPor` = quem ordenou, `PuladaMotivo`) a partir de `nao-iniciado`, `executando`, `aguardando-aprovacao`, `bloqueada` ou `falhou` (a pipeline do qa que ainda rodava não é cancelada aqui: o webhook dela passa a ser ignorado). `prd` vai a `aguardando-aprovacao`. Com `aceitarBloqueantes`, o Atalho chama a Exceção em lote da E2b para cada Etapa `qa`/`hml` `bloqueada`, com o Ambiente da Etapa **mais** `producao`, para o gate de produção já encontrar os Achados cobertos. Quem usa o Atalho não precisa ser quem ordenou (o nome de quem ordenou é um campo); quem **abriu** a Entrega não confirma a produção depois, como acima.
- O Atalho **não pula** a trava de dependência da Liberação (E7) nem o gate (o `esteira-gate` de produção segue como na E2).

Fica de **fora** (e em qual fatia entra):
- Disparar o deploy do `hml` depois do aprovar do `qa`, e de produção depois do confirmar; Em fila, Superado, ocupação, reexecutar: **E4** (o bot lê o estado que esta fatia grava).
- Postar na MR da Fatia o nome de quem ordenou o Atalho e o motivo (ADR-0021): precisa de um tipo novo de Ação do bot, **E4**. Aqui o registro fica na Etapa e na Auditoria.
- Liberação, liberar os dois Fluxos, Excluir: **E7**. Cancelar/reverter a Entrega: **E6**.
- Caixa "Aguardando você", e-mail e aprovar pelo e-mail: **E3b**. Pedir hotfix e abrir a Entrega do hotfix: **E3c**; o Atalho daqui já serve a ele.
- Projetos da própria Esteira (`ESTEIRA_FALLBACK=true`) seguem fora do esquema (ADR-0025).

## Dados
Migration **expand-only** (colunas nulas novas), schema `esteira`, em `EtapaFluxo`:

| Campo | Regras |
|---|---|
| `DecididaPorSub`, `DecididaPorNome` (até 200) | quem aprovou, reprovou ou confirmou; nulos até a decisão |
| `DecididaEm` | data da decisão |
| `MotivoDaDecisao` (10–2000) | obrigatório em reprovação e autoaprovação; opcional (se vier, 10–2000) nos demais |
| `Autoaprovacao` (bool, padrão `false`) | a decisão foi do MOR que abriu a Entrega |
| `ConfirmadaEm` | só na `prd`: o Publicador confirmou, o bot ainda não executou |

`EstadoEtapa` ganha `Reprovada` (texto `reprovada`, kebab-case). `EstadoDaEntrega`: `Reprovada` entra em "Bloqueada ou com falha"; `VezDe` ganha `Publicador` (prd `aguardando-aprovacao` sem `ConfirmadaEm`). Limites de entrada: nome de quem ordenou 1–200, motivo do Atalho 10–1000 (o limite da `PuladaMotivo` da E1b); acima ou abaixo → `422 aprovacao.corpo-invalido`, sem gravar nada.

## Backend
`Esteira.Domain/Entregas` (transições na `EtapaFluxoEntity`), `Esteira.Application/Entregas/Aprovacoes` (comandos), `Esteira.Data` (colunas e migration), `Esteira.Api/Controllers` (`EntregasController`).

**Domínio.** `EtapaFluxoEntity.Aprovar(pessoa, autoaprovacao, motivo?, em)` e `Reprovar(pessoa, motivo, em)` só de `aguardando-aprovacao` em `qa`/`hml`; `Confirmar(pessoa, autoaprovacao, motivo?, em)` só na `prd` `aguardando-aprovacao` sem `ConfirmadaEm`; `Pular` passa a aceitar os estados do Atalho acima. Fora da tabela: `409 aprovacao.estado-invalido`. `FluxoEntity.AplicarAprovacao(...)` move a `prd` para `aguardando-aprovacao` quando `qa` e `hml` ficam `concluido`/`pulada`. A regra "quem abriu" vive no domínio, recebendo `abertaPorPessoaId`.

**Permissões.** `OperacaoAplicacao.AprovarEtapa` (Aprovador técnico), `ConfirmarProducao` e `UsarAtalho` (Publicador); MOR em todas. A autorização parte da Aplicação da **Entrega do registro**, nunca do corpo: Entrega inexistente e pessoa sem papel respondem o mesmo `404`; papel sem a ação, `403`.

**Rotas (front, sessão, `Features:E3`).** Sob `api/v1/entregas/{entregaId}/fluxos/{fluxoId}`, erros pela ADR-0003:
- `POST etapas/{qa|hml}/aprovar` `{ motivo? }` · `POST etapas/{qa|hml}/reprovar` `{ motivo }` · `POST etapas/prd/confirmar` `{ motivo? }` → a Etapa atualizada. `motivo` é exigido na autoaprovação.
- `POST atalho` `{ ordenadoPor, motivo, aceitarBloqueantes, validaAte? }` → `{ etapas, excecoesCriadas }`. Só com `qa` e `hml` ainda não decididos (`concluido`/`reprovada` → `409 atalho.etapa-ja-decidida`). `aceitarBloqueantes` reaproveita o serviço da Exceção em lote (E2b), com `validaAte` ≤ 90 dias; sem Achado bloqueante o lote é no-op, não erro.
- A leitura da Entrega (`GET /api/v1/entregas/{id}`) ganha por Etapa `decididaPor`, `decididaEm`, `motivoDaDecisao`, `autoaprovacao`, `confirmadaEm` e, por Fluxo, `permissoes { podeAprovar, podeReprovar, podeConfirmarProducao, podeUsarAtalho, seraAutoaprovacao }`, calculadas pelas **mesmas regras** das rotas.
- Auditoria (X1) na mesma transação, categoria `Aprovacao` (acrescentada se não existir), com `Autoaprovacao` e o motivo. Depois do commit, evento `EntregaAtualizada` (E1b) por Etapa mudada; falha do tempo real nunca desfaz a decisão.
- Etapa que o webhook ou o `esteira-abrir` já moveu: a gravação usa o token de concorrência da Etapa (E1b); o `esteira-abrir` de produção com Atalho na pipeline segue como na E1b (`pular` fora da tabela é no-op).

Concorrência: aprovar/reprovar (qa, hml), confirmar (prd), Atalho (as três Etapas do Fluxo) e o webhook/`esteira-abrir` gravam a mesma Etapa; todos usam o token e recusam o perdedor.

## Frontend
Tela da Entrega (`etapa-painel`, `fluxo-faixa`): no painel da Etapa ativa, **Aprovar QA/HML**, **Reprovar** (gaveta com motivo e contador de 2000), **Confirmar produção**, **Usar o Atalho** (gaveta do protótipo: quem ordenou, motivo, caixa "aceitar todos os achados bloqueantes", aviso de que não pula o gate nem a trava da Liberação). Botão sem permissão fica desativado com o motivo no `title` (Aprovador técnico / Publicador / "quem abriu não decide"). Pill **autoaprovação** e motivo obrigatório quando `seraAutoaprovacao`. Etapa `reprovada` com o nome, o motivo e a cor de bloqueio; Etapa `pulada` mostra quem ordenou e o motivo. Tudo atrás de `Features:E3` e do que vier em `permissoes`; o front nunca decide permissão sozinho. Serviço de preview com os cenários acima; tipos do OpenAPI gerado.

## Infra
N/A

## Critérios (EARS)
1. Quando o Aprovador técnico (que não abriu a Entrega) aprova o `qa` ou o `hml` em `aguardando-aprovacao`, a Esteira deve levar a Etapa a `concluido`, gravar quem decidiu e quando, auditar e publicar `EntregaAtualizada`.
2. Quando o `hml` fica `concluido` ou `pulada` e o `qa` também, a Esteira deve levar a `prd` a `aguardando-aprovacao`, com a Entrega mostrando a vez do Publicador.
3. Quando o Aprovador técnico reprova o `qa` ou o `hml` com motivo de 10 a 2000 caracteres, a Esteira deve levar a Etapa a `reprovada` (não a `falhou`), registrar quem e por quê, e a Entrega deve ficar "Bloqueada ou com falha".
4. Se a reprovação vem sem motivo ou com motivo fora de 10–2000, a Esteira deve recusar com `422 aprovacao.corpo-invalido`, sem gravar.
5. Quando o Publicador (que não abriu a Entrega) confirma a produção com `qa` e `hml` `concluido`/`pulada` e a `prd` em `aguardando-aprovacao`, a Esteira deve gravar `ConfirmadaEm` e quem confirmou, manter o estado `aguardando-aprovacao` e a Entrega deve mostrar "Em andamento".
6. Se a pessoa que abriu a Entrega tenta aprovar o `qa`/`hml` ou confirmar a produção sem ser MOR, a Esteira deve recusar com `403 aprovacao.quem-abriu-nao-decide`.
7. Quando o MOR que abriu a Entrega aprova ou confirma com motivo de 10 a 2000 caracteres, a Esteira deve aceitar e marcar a decisão como `Autoaprovacao`; sem motivo, recusar com `422 aprovacao.corpo-invalido`.
8. Se a pessoa não tem o papel da etapa (Aprovador técnico para qa/hml; Publicador para produção e Atalho), a Esteira deve recusar com `403`; se não tem papel algum na Aplicação ou a Entrega não existe, com o mesmo `404`.
9. Se a Etapa não está no estado que a ação exige (já decidida, `executando`, `bloqueada`, `reprovada`), a Esteira deve recusar com `409 aprovacao.estado-invalido`, sem mudar nada.
10. Quando o Publicador usa o Atalho num Fluxo com nome de quem ordenou (1–200) e motivo (10–1000), a Esteira deve levar `qa` e `hml` a `pulada` com `PuladaPor` e `PuladaMotivo`, levar a `prd` a `aguardando-aprovacao` e auditar quem usou o Atalho e quem ordenou.
11. Se o Atalho vem sem nome ou sem motivo, ou com algum fora dos limites, a Esteira deve recusar com `422 aprovacao.corpo-invalido`, sem gravar.
12. Se `qa` ou `hml` do Fluxo já está `concluido` ou `reprovada`, a Esteira deve recusar o Atalho com `409 atalho.etapa-ja-decidida`.
13. Quando o Atalho vem com `aceitarBloqueantes` e uma Etapa `qa`/`hml` está `bloqueada`, a Esteira deve criar as Exceções em lote (Ambiente da Etapa e `producao`, prazo ≤ 90 dias, ordenadas por quem ordenou) na mesma operação; se o lote falhar, nada do Atalho deve ser gravado.
14. Enquanto o Fluxo tem Achado crítico ou alto sem Exceção, a Esteira deve manter o gate de produção como na E2: ter usado o Atalho não dispensa o `esteira-gate` de `production`, e `qa`/`hml` `pulada` não contam como bloqueadas na `pipeline.etapa-anterior-bloqueada`.
15. Se duas requisições simultâneas decidem a mesma Etapa (aprovar × reprovar, aprovar × aprovar, Atalho × aprovar, ou uma decisão × o webhook/`esteira-abrir`), a Esteira deve aceitar uma e recusar a outra com `409` (`aprovacao.estado-invalido`), nunca `500`.
16. Quando a Entrega é lida, a Esteira deve devolver por Fluxo as permissões (`podeAprovar`, `podeReprovar`, `podeConfirmarProducao`, `podeUsarAtalho`, `seraAutoaprovacao`) calculadas pelas mesmas regras das rotas, e por Etapa os dados da decisão.
17. Enquanto `Features:E3` está desligado, a Esteira deve responder `404` nas rotas novas e a tela deve ocultar os botões, sem alterar a leitura da Entrega.
18. Quando a tela da Entrega mostra uma Etapa com decisão possível, o front deve exibir só os botões que `permissoes` autoriza (os demais desativados com o motivo), pedir motivo na reprovação e na autoaprovação, e mostrar `reprovada` e `pulada` com quem decidiu/ordenou e o motivo, tanto no painel da Etapa quanto na faixa do Fluxo.

## Testes
Marca `E3` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio (xUnit):** tabela de transições de `Aprovar`/`Reprovar`/`Confirmar`/`Pular` ampliado (1, 3, 5, 9, 12), regra "quem abriu" e autoaprovação (6, 7), `EstadoDaEntrega` com `Reprovada` e `Publicador` (3, 5), `prd` movendo-se com `qa` e `hml` (2).
- **Aplicação:** handlers com repositórios falsos: papéis e 404/403 (8), limites e motivo (4, 7, 11), Atalho com lote atômico (10, 13), auditoria e evento (1, 10).
- **Integração (PostgreSQL real):** migração expand-only e persistência dos campos; Etapa `reprovada` lida de volta; corrida com barreira nas duas chamadas de cada par listado no critério 15, incluindo a corrida com o webhook; contrato OpenAPI das rotas e das permissões (16); flag desligado (17); gate de produção intacto com Etapas `pulada` (14).
- **Front (Vitest + axe):** botões por permissão e motivo no `title`, gavetas Reprovar e Atalho, pill de autoaprovação, Etapas `reprovada`/`pulada` (18); E2E dos cenários do preview com axe na tela da Entrega.

## Atualização de 2026-12-30

- **Confirmar a produção é recusado na hora** (`aprovacao.producao-bloqueada`) quando o que o QA achou já bloqueia pela política de produção, considerando as Exceções vigentes. A reanálise da imagem pelo Trivy continua.
- **Quem ordenou** (Atalho e Exceção em lote): a tela sugere as pessoas com papel na Aplicação e aceita um nome digitado. O nome digitado não é conferido; a confirmação por e-mail fica para depois.
- **Ordem** (ADR-0028): o front só é aprovado ou confirmado depois da API.
