# 03 — Análises, achados e o gate de segurança (`esteira-gate` e `esteira-resultado`)

risco: alto   <!-- é a autoridade que bloqueia ou libera a publicação (fail-closed), valida id_token de terceiro, recebe texto de terceiro (achados) e traz migração de banco -->
base: workspace@340ac29 · esteira-api@472040c · esteira-frontend@004defe · 2026-11-28
flag: sim   <!-- `Features:E2` gateia só a LEITURA (rota `GET` e a aba da tela). `gate` e `resultado` não têm flag: um gate que responde 200 "por estar desligado" seria bypass de segurança; nada os chama até o template-ci v3 enviar as Análises -->
preview: features/entregas — rota `/entregas/<id de exemplo>` (painel da Etapa, aba Análises)

## Contexto necessário
- CONTEXT-MAP.md (Análise, Achado, Política de segurança, Exceção, Artefato, Atalho, Etapa)
- docs/adr/0008-esteira-decide-e-orquestra.md (fail-closed, `esteira-gate` e `esteira-resultado`), 0012-agentes-no-ci.md (formato da Análise é desta fatia; teto de custo), 0013-contrato-da-pipeline.md, 0017-execucao-no-claude-code.md, 0020-kubernetes-local-e-validacao-por-fatia.md (DAST: o job ZAP gera, o agente `security` só lê, a Política bloqueia), 0021-esteira-autoridade-do-processo.md (o que roda depois do deploy só registra e barra a próxima promoção), 0023-etapas-do-fluxo.md (estado **Bloqueada** e do Fluxo), 0003-erros.md, 0002-paginacao.md, 0011-tempo-real-sse.md, 0026-flags-da-esteira-ligados-por-padrao.md
- docs/agents/padrao-api.md (erros, paginação, identificadores, permissões, flags, superfície da pipeline) · docs/agents/padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- docs/design/prototipos/prototipo-entrega.html (`detQaHml`: contadores de severidade, abas Visão geral e Análises, "Do Artefato" e "Do Deploy"; **só a parte de leitura**; sem Exceção, que é da E2b) e README.md · docs/design/principios.md
- docs/mudancas-template.md (itens 1, 1.1, 5, 6 e 8) · `../template-ci/docs/contrato-pipeline-v2.md` · `../template-ci/security/gate.yml` e `tools/security-scanner/.../Reporting/Finding.cs` (formato atual do `consolidated.json`)
- specs/feature/entrega/01-entrega-e-fluxo.md (`esteira-abrir`, `PorteiroDaPipeline`) · specs/feature/entrega/02-tela-da-entrega.md (Etapa, estados, `entrega.atualizada`) · specs/feature/aplicacoes/01-cadastro-aplicacao.md (Política de severidade) · specs/feature/aplicacoes/02-teto-de-custo-dos-agentes.md
- esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md

## Ideia
Hoje o `security-gate` do template decide sozinho (`SECURITY_FAIL_ON`) e o relatório é só artifact. Esta fatia põe a **Esteira como autoridade**: a pipeline envia as **Análises** (cada uma com seus **Achados**) e a Esteira decide, pela **Política de segurança** da Aplicação naquele Ambiente, se o deploy pode seguir (`esteira-gate`, antes do deploy). Depois do deploy, a pipeline envia as Análises que dependem da aplicação rodando (`esteira-resultado`); a Esteira só **registra** e, se a Política seria violada, **barra a próxima promoção** marcando a Etapa como **Bloqueada**. A tela da Entrega mostra, por Etapa, o estado Bloqueada e uma aba **Análises** (do Artefato e do Deploy) com os contadores e os Achados.

O **formato da Análise** (que a ADR-0012 delegou a esta spec) é o mesmo para ferramentas e agentes (`code-review`, `security`, `qa`). O **teto de custo dos agentes** já é devolvido no `esteira-abrir` (X3); aqui a Esteira só **guarda o `custo_usd`** que o agente reporta.

Fica de **fora** (e em qual fatia entra):
- **Exceção** (pedir, aprovar, prazos, renovar, revogar, em lote, e o Achado "coberto"): **E2b**. Aqui existe a porta `IExcecoesVigentesQuery`, implementada sem nenhuma Exceção; a E2b a implementa de verdade e o gate passa a descontar os Achados cobertos sem mudar o contrato. Enquanto isso, nada cobre Achado: crítica ou alta bloqueia sempre.
- **Aprovar** qa e hml, papel por etapa e **Atalho** com verificação de papel: **E3**. Aqui o Atalho continua só exigindo nome e motivo (E1); o gate **vale também no Atalho**.
- **Liberar a ocupação** de hml/produção de um Fluxo bloqueado, Superado e fila: **E4**. Aqui a reserva do `esteira-abrir` fica como está.
- **Os jobs `esteira-gate`/`esteira-resultado` do template-ci**, a imagem `agent-runner` (item 8) e a troca do `security-gate` local: o template-ci é repositório compartilhado (CLAUDE.md, "Melhoria em repositório compartilhado"); ao fim desta fatia vira **issue** no `orchestration-ai/ai-pipeline/template-ci` (`/issue-ai`), com o contrato escrito aqui. O servidor é aditivo: o template v3 atual não chama as rotas novas e continua funcionando.
- **Notas de entrega** e screenshots do agente de qa: **E5**. **Backups**: **X4**. **Indicadores**: **X2**.
- Projetos da própria Esteira (`ESTEIRA_FALLBACK=true`) seguem fora do esquema: não chamam o gate (ADR-0025).

## Dados
Migration **expand-only** (tabelas novas), schema `esteira`. `Id` (long) e `PublicId` (Guid v7) em todas.

| Entidade | Campos | Regras |
|---|---|---|
| `Analise` | `FluxoId`, `Ambiente` (`qa`, `hml`, `producao`), `Escopo` (`artefato`, `deploy`), `DestinoNome` (até 100, nulo; só no `deploy`), `Fonte` (1–64, `[a-z0-9-]`: `opengrep`, `trivy-fs`, `trivy-image`, `checkov`, `betterleaks`, `zap`, `smoke`, `rollout`, `agent-code-review`, `agent-security`, `agent-qa`…), `Tipo` (`ferramenta`, `agente`), `Veredito` (`aprovado`, `reprovado`, `erro`), `CustoUsd` (decimal ≥ 0, nulo), `PipelineGitLabId` (long), `RecebidaEm` | **Índice único** `FluxoId + Ambiente + Escopo + Fonte + DestinoNome (nulo = '') + PipelineGitLabId`: o reenvio do mesmo job substitui a Análise (e os Achados dela), nunca duplica. Fonte desconhecida é aceita (formato `[a-z0-9-]`): a Esteira não mantém lista de ferramentas |
| `Achado` | `AnaliseId`, `Severidade` (`critica`, `alta`, `media`, `baixa`, `info`), `Titulo` (1–300), `RegraId` (até 200, nulo), `Arquivo` (até 500, nulo), `Linha` (int ≥ 1, nulo), `Descricao` (até 2000, nulo), `ChaveDoTipo` (até 300) | `ChaveDoTipo` é calculada **no servidor**: `<fonte>:<regra_id>` (ou `<fonte>:<título em minúsculas, espaços colapsados>` sem `regra_id`). É o "tipo de Achado" que a Exceção da E2b vai cobrir (formato igual ao do `.security-ignore`). `info` é guardado e mostrado, nunca conta para a Política |
| `DecisaoDoGate` | `FluxoId`, `Ambiente`, `Momento` (`gate`, `resultado`), `Decisao` (`liberado`, `avisou`, `bloqueado`), `Critica`, `Alta`, `Media`, `Baixa` (contagem **depois** das Exceções), `Motivo` (`gate.bloqueado`, `gate.analise-com-erro`, `resultado.bloqueado`, nulo), `PipelineGitLabId`, `DecididaEm` | Guarda **o que foi decidido na hora** (a Política pode mudar depois). Único por `FluxoId + Ambiente + Momento + PipelineGitLabId`: reenvio sobrescreve |
| `EtapaFluxo` (E1b) | novo estado `bloqueada` (texto, sem mudar a coluna; conferir se há `CHECK` e ajustar na migration) | `CodigoFalha` guarda o `Motivo` da decisão |

Limites de entrada (validados antes de gravar): corpo até **2 MB**; até **20 Análises** por chamada; até **2000 Achados** por Análise; cadeias acima dos tamanhos da tabela → `422 pipeline.corpo-invalido`, sem gravar nada.

## Backend
`Esteira.Domain/Analises` (Análise, Achado, avaliação do gate), `Esteira.Domain/Entregas` (Etapa), `Esteira.Application/Analises` (handlers, portas), `Esteira.Data` (mapeamentos `Write/` e `Read/`, repositórios, migration) e `Esteira.Api` (`Pipeline/` e `Controllers/`).

**Domínio.** `Analise.Criar(...)` valida fonte, tipo, veredito, escopo (`destino` só no `deploy`), `custo_usd ≥ 0` e calcula `ChaveDoTipo`. `AvaliadorDoGate.Avaliar(analises, politica, excecoes)` é **função pura** e devolve `{ Decisao, Contagem, Motivo }`:
1. Conta os Achados por severidade (`info` fora), **descontando os cobertos** por `excecoes` (conjunto de `ChaveDoTipo`; vazio nesta fatia).
2. Compara com os limites da Política do Ambiente (`LimitesSeveridadeValueObject.ObterExcessos`; limite `null` = sem limite). Excesso com Modo `bloqueia` → `bloqueado` (`gate.bloqueado` no gate, `resultado.bloqueado` no resultado); excesso com Modo `avisa` → `avisou`; sem excesso → `liberado`. O piso fixo (qa, hml e produção bloqueiam crítica e alta) já está garantido pelo cadastro (A1); o avaliador só lê a Política gravada.
3. **Só no gate:** `Veredito = erro` de Análise de `Tipo = ferramenta` → `bloqueado` com `gate.analise-com-erro` (a ferramenta não produziu relatório: fail-closed). `erro` de `Tipo = agente` só é registrado (o agente `security` apenas lê o relatório; quem bloqueia é a Política, ADR-0020) e a decisão segue pelas contagens.
4. Lista de Análises vazia → `gate.sem-analises`.

`EtapaFluxoEntity` ganha `Bloquear(motivo, em)`: de `executando` ou `aguardando-aprovacao` → `bloqueada`, guardando `CodigoFalha = motivo`; de qualquer outro estado é no-op (transição fora da tabela, com log, nunca erro para quem chamou, como na E1b). `IniciarExecucao` passa a aceitar `bloqueada` (reexecução do Fluxo depois da correção); `AplicarStatusDaPipeline` **não** muda uma Etapa `bloqueada` (nem `success` nem `failed`): quem a tira daí é a reexecução (ou a Exceção da E2b). O estado da Entrega `bloqueada-ou-falha` passa a incluir Etapa `bloqueada` (a E1b só olhava `falhou`).

**Rotas da pipeline** (documento OpenAPI `pipeline-v2`, controller `PipelineV2Controller`, mesma autenticação `id_token` e o mesmo `PorteiroDaPipeline` do `esteira-abrir`: token, `project_path` = `projeto`, Projeto ativo, corpo):

`POST /api/pipeline/v2/gate` — chamado depois do stage `security`, antes do deploy, nos processos `fluxo` (env `qa` ou `production` com Atalho) e `promocao` (env `hml` ou `production`):

```
{ "process": "fluxo", "env": "qa", "entrega_id": "<guid>", "fluxo_id": "<guid>", "sha": "<40 hex>",
  "projeto": "grupo/app-api", "pipeline_id": "2841",
  "analises": [
    { "fonte": "opengrep", "tipo": "ferramenta", "escopo": "artefato", "veredito": "reprovado",
      "achados": [ { "severidade": "high", "titulo": "SQL injection", "regra_id": "csharp.sqli", "arquivo": "src/Repo.cs", "linha": 42, "descricao": "…", "trecho": "…" } ] },
    { "fonte": "agent-security", "tipo": "agente", "escopo": "artefato", "veredito": "aprovado", "custo_usd": 0.31, "achados": [] } ] }
```

`severidade` aceita `critical`, `high`, `medium`, `low`, `info` (sem diferenciar maiúsculas; o template converte do scanner) e mapeia para `critica`, `alta`, `media`, `baixa`, `info`; qualquer outro valor → `422 pipeline.corpo-invalido` (nada de achado descartado em silêncio). Passos, nesta ordem, **qualquer falha é 4xx e a pipeline reprova**:
1. Autentica e valida o corpo (como o `esteira-abrir`; `401 pipeline.token-invalido`, `403 pipeline.projeto-nao-reconhecido`, `422 pipeline.corpo-invalido`). `process`/`env` combinando como no `esteira-abrir` (senão `422 pipeline.processo-nao-suportado`).
2. Entrega e Fluxo: `409 pipeline.sem-entrega-aberta`; Ambiente habilitado: `422 ambiente.desabilitado`; o Fluxo tem de ter SHA (`409 pipeline.sem-artefato`) igual ao do corpo (`409 pipeline.sha-diferente`). O gate **nunca registra SHA**: quem o registra é o `esteira-abrir`.
3. `analises` vazia → `422 gate.sem-analises`.
4. Grava as Análises e os Achados (substituindo as do mesmo job), avalia, grava a `DecisaoDoGate` e, se `bloqueado`, a Etapa vai para `bloqueada` (só com `Features:E1b` ligado, como o resto da escrita de Etapa) e a resposta é `409 gate.bloqueado` ou `409 gate.analise-com-erro`, com a contagem por severidade no texto do erro. A gravação das Análises e da decisão **acontece também quando bloqueia** (é a evidência da tela).
5. `liberado` ou `avisou` → `200 { "decisao": "liberado|avisou", "contagem": { "critica": 0, "alta": 0, "media": 2, "baixa": 1 } }`.

`POST /api/pipeline/v2/resultado` — chamado depois do deploy e das verificações (smoke, ZAP, rollout, agente de qa), nos mesmos processos. Mesmo corpo, mas `escopo: "deploy"` e `destino` (nome do Destino) em cada Análise; `fonte` de rollout e health entram como Análise com `veredito` (sem Achados). Mesmos passos 1 e 2. **Só registra:** responde `200 { "decisao": … , "contagem": … }` mesmo quando a Política seria violada (o deploy já aconteceu, ADR-0021). Efeitos:
- Em `qa` e `hml`: grava Análises e decisão; se `bloqueado`, a Etapa vai para `bloqueada` (`resultado.bloqueado`), o que **barra a próxima promoção** (abaixo).
- Em `production`: grava e mostra, **nunca** bloqueia (smoke e ZAP passivo só alertam; a decisão fica `avisou` quando excederia) — a verificação técnica e o alerta são do humano (ADR-0023).
- Análise `Escopo = artefato` no `resultado`, ou `Escopo = deploy` no `gate`: `422 pipeline.corpo-invalido`.

**Barrar a próxima promoção.** O `esteira-abrir` (`AbrirPipelineHandler`) passa a recusar `promocao` (`hml` ou `production`) quando alguma **Etapa anterior do mesmo Fluxo** está `bloqueada`: `409 pipeline.etapa-anterior-bloqueada`. O Atalho (`fluxo` em `production`) não tem Etapa anterior bloqueada (qa e hml ficam `puladas`) e não é barrado por isso; é barrado pelo próprio gate de produção. A reexecução do `fluxo` em `qa` (`esteira-abrir` outra vez) devolve a Etapa a `executando` e o gate/resultado são reavaliados com as Análises novas.

**Tempo real.** Depois do commit que muda uma Etapa, publica `entrega.atualizada` (o mesmo evento da E1b); falha ao publicar nunca derruba o gate nem o resultado.

**Leitura (front, sessão, `Features:E2`):**
- `GET /api/v1/entregas/{entregaId}/fluxos/{fluxoId}/etapas/{etapa}/analises` (`etapa` = `qa`, `hml`, `prd`) → `{ gate: { momento, decisao, motivo, contagem{critica,alta,media,baixa}, decididaEm } | null, analises: [{ id, escopo, fonte, tipo, veredito, destino, custoUsd, recebidaEm, contagem{critica,alta,media,baixa,info} }] }`. Mostra as Análises da **última pipeline** que gravou naquele Ambiente (maior `PipelineGitLabId`); Etapa sem Análise: `analises: []`, `gate: null`.
- `GET /api/v1/entregas/{entregaId}/fluxos/{fluxoId}/analises/{analiseId}/achados?severidade=` (paginado, ADR-0002, `X-*`) → `[{ severidade, titulo, regraId, arquivo, linha, descricao, trecho }]`, ordenado da mais grave para a menos.
- Quem pode ver: papel qualquer na Aplicação da Entrega ou MOR; Entrega, Fluxo ou Análise inexistente **ou** sem acesso → o mesmo `404` (`entrega.nao-encontrada`), sem revelar existência.
- `GET /api/v1/entregas/{id}` (E1b) passa a aceitar o estado de Etapa `bloqueada` (com `codigoFalha`).

**Concorrência.** Caminhos que gravam: (a) `gate` (Análises, Achados, decisão e Etapa); (b) `resultado` (idem); (c) a Etapa pelo `esteira-abrir` e pelo webhook, que já têm o token otimista da E1b. O reenvio simultâneo do mesmo job se resolve pelo **índice único** da `Analise` (substituição, não duplicata) e a Etapa segue o padrão da E1b (relê e reaplica uma vez; conflito persistente → o estado do vencedor prevalece, **sem 500**). Conflito entre `Bloquear` e o webhook: `bloqueada` prevalece sobre `falhou`/`aguardando-aprovacao` (gate e resultado relêem a Etapa e reaplicam).

**Segurança.** O `id_token` nunca vai a log nem a corpo de erro. **Os Achados são texto de terceiro** (saída de ferramenta e de agente de IA): são armazenados e devolvidos como texto puro, com os tamanhos limitados acima, nunca interpretados e **nunca escritos no log** (o log leva só contagens e ids). Erro 4xx do gate não repete `titulo`/`descricao` dos Achados. Sem enumeração: a mesma recusa para Projeto inexistente e de outra Aplicação (`403` uniforme, como no E1). `custo_usd` é só informativo: a Esteira não recusa por ele (o teto é imposto pelo runner, ADR-0012).

**Achado de código depois do qa.** A promoção só analisa a imagem. Por isso o `esteira-gate` de `hml` e de `production` copia para o Ambiente as Análises de `artefato` da última pipeline de `qa` do mesmo Fluxo (mesmo SHA) cujas fontes não vieram no corpo, e avalia tudo junto pela Política do Ambiente. A cópia guarda `HerdadaDe` (`qa`, nulo = rodou no próprio Ambiente), não leva `custo_usd` e é substituída no reenvio como as outras. Fontes que rodaram de novo valem pelo resultado novo. O template não muda. Um Ambiente mais rígido que o qa passa a barrar achado de código.

## Frontend
Em `features/entregas` (a tela da E1b), atrás de `Features:E2`:
- **Estado da Etapa `bloqueada`:** pill com ícone de cadeado e texto "Bloqueada" (nunca só cor), na faixa do Fluxo e no painel da Etapa; o estado da Entrega `bloqueada-ou-falha` já a cobre. `entrega.page` passa a refletir `bloqueada` vindo do `GET` e de `entrega.atualizada`.
- **Painel da Etapa (qa e hml; prd só leitura):** abas **Visão geral** e **Análises**. Visão geral: os quatro contadores de severidade (Crítica, Alta, Média, Baixa) da última decisão, a linha "Gate" (Liberado / Avisou / **Bloqueou: N crítica(s)…**) e a data. **Análises:** uma tabela fixa (Análise, Onde rodou: Artefato ou o Destino, Resultado, Veredito, Achados); o ícone de olho abre os Achados (severidade, título, regra, `arquivo:linha` com o **trecho do código** quando a ferramenta informa, descrição), filtrável por severidade, num **diálogo no meio da tela, de tamanho fixo**: filtro sem resultado mantém a tabela, com uma célula só centralizada. O Smoke não tem olho; sem Achado o olho fica desativado. Análise de agente mostra o custo (`custoUsd`) discreto.
- Texto de Achado e de Análise vem de terceiro: **sempre como texto** (interpolação do Angular, nunca `innerHTML`/Markdown), com quebra e corte visual seguros para cadeia longa.
- **Ao vivo:** o `entrega.atualizada` já assinado pela E1b recarrega a Entrega; o painel aberto recarrega as Análises.
- Sem botão de Exceção, aprovar nem Atalho (E2b e E3). Estados vazio ("nenhuma Análise recebida ainda"), carregando e erro com tentativa de novo, acessíveis (axe) e responsivos.
- Camadas do `padrao-frontend.md`: serviço de API tipado pelos tipos gerados do OpenAPI, estado no serviço da feature, componentes burros. O agente `ui` cria os dados falsos do preview, tipados pelo contrato (dado fora do contrato quebra o build).

## Infra
Sem pedido novo (nenhuma chave nova: `Pipeline:Audience` e `GitLab:Url` já existem). Ao fim da fatia: **issue no template-ci** (via `/issue-ai`) com o contrato `gate`/`resultado`, a conversão de severidade do `consolidated.json` para o formato desta spec, os jobs `esteira-gate` e `esteira-resultado`, o campo `teto_custo_usd` (pendência 8.1) e a regra de que `ESTEIRA_FALLBACK=true` não os chama.

## Critérios (EARS)
1. Quando o `esteira-gate` recebe `id_token` válido e Análises de um Fluxo com Artefato cujos Achados não excedem a Política do Ambiente (qa, hml ou produção), a Esteira deve gravar as Análises, os Achados e a decisão e responder 200 `liberado` com a contagem por severidade; Achados `media`, `baixa` e `info` sem limite na Política nunca bloqueiam.
2. Se os Achados excedem a Política com Modo `bloqueia` (no piso fixo: crítica ou alta), a Esteira deve gravar Análises e decisão, levar a Etapa para `bloqueada` e recusar com `409 gate.bloqueado`; o Atalho (`fluxo` em `production`) não pula o gate.
3. Se uma Análise de `Tipo = ferramenta` chega com `veredito = erro`, a Esteira deve recusar o gate com `409 gate.analise-com-erro`; se for de `Tipo = agente`, deve registrá-la e decidir só pelas contagens.
4. Se o `esteira-gate` chega sem Análises, ou com severidade desconhecida, fonte fora de `[a-z0-9-]`, `custo_usd` negativo, `escopo` `deploy`, ou acima dos limites de tamanho, a Esteira deve recusar (`gate.sem-analises` ou `pipeline.corpo-invalido`) sem gravar nada.
5. Se o `esteira-gate` ou o `esteira-resultado` chega sem `id_token` válido, com `projeto` diferente do token, sem Entrega aberta, com SHA diferente do registrado no Fluxo ou sem Artefato, ou com `process`/`env` não suportado, a Esteira deve recusar com os mesmos códigos do `esteira-abrir` (`pipeline.token-invalido`, `pipeline.projeto-nao-reconhecido`, `pipeline.sem-entrega-aberta`, `pipeline.sha-diferente`, `pipeline.sem-artefato`, `pipeline.processo-nao-suportado`), sem consultar Análises e sem registrar SHA.
6. Quando o mesmo job reenvia o `esteira-gate` ou o `esteira-resultado` (retry), a Esteira deve substituir as Análises, os Achados e a decisão daquele job, ficando exatamente uma Análise por chave (`Fluxo + Ambiente + Escopo + Fonte + Destino + pipeline`).
7. Se dois envios simultâneos do mesmo job (`gate`, `resultado`) ou um deles e o webhook ou o `esteira-abrir` gravam a mesma Etapa ao mesmo tempo, a Esteira deve aceitar um resultado coerente (uma Análise por chave; `bloqueada` prevalece sobre `falhou` e `aguardando-aprovacao`), nunca responder 500 nem duplicar Análise.
8. Quando o `esteira-resultado` chega para `qa` ou `hml` com Achados que excedem a Política, a Esteira deve registrar as Análises do Deploy por Destino, responder 200 e levar a Etapa para `bloqueada` (`resultado.bloqueado`); em `production` deve registrar e responder 200 sem bloquear a Etapa (decisão `avisou`).
9. Enquanto uma Etapa anterior do Fluxo está `bloqueada`, o `esteira-abrir` de uma `promocao` deve recusar com `pipeline.etapa-anterior-bloqueada`; o `fluxo` em `production` (Atalho) não deve ser barrado por isso.
10. Quando o `esteira-abrir` de `fluxo` em `qa` (ou da `promocao` da Etapa) chega para uma Etapa `bloqueada`, a Esteira deve devolvê-la a `executando`; enquanto está `bloqueada`, o webhook (`success`, `failed`, `canceled`) não deve alterá-la.
11. Enquanto alguma Etapa de um Fluxo está `bloqueada`, o estado da Entrega deve ser `bloqueada-ou-falha`, e a Esteira deve publicar `entrega.atualizada` depois do commit que a bloqueou (falha ao publicar não derruba o gate).
12. Quando uma pessoa com papel qualquer na Aplicação (ou MOR) pede as Análises de uma Etapa, a Esteira deve devolver a decisão e as Análises da última pipeline que gravou naquele Ambiente, com contagem por severidade; Etapa sem Análise devolve lista vazia e `gate: null`; com `Features:E2` desligado a rota não existe.
13. Quando a pessoa pede os Achados de uma Análise, a Esteira deve devolver a lista paginada (`X-*`), da mais grave para a menos, filtrável por severidade; Entrega, Fluxo ou Análise inexistente, ou sem acesso, deve responder o mesmo `404` (`entrega.nao-encontrada`).
14. Se um Achado (título, descrição, arquivo) traz marcação HTML ou Markdown, a Esteira deve devolvê-lo como texto puro, o front deve exibi-lo como texto (sem interpretar) e o log nunca deve conter `titulo` nem `descricao` de Achado nem o `id_token`.
15. Quando uma Análise de agente traz `custo_usd`, a Esteira deve guardá-lo e mostrá-lo na Análise; a Esteira não deve recusar nem bloquear por ele.
16. Quando a pessoa abre uma Etapa `bloqueada`, o front deve mostrar o estado "Bloqueada", os quatro contadores, a linha "Gate de segurança" com o motivo e a aba Análises com "Do Artefato" e "Do Deploy" (por Destino); ao chegar `entrega.atualizada`, deve recarregar sem a pessoa apertar nada.
17. Quando a pessoa abre os Achados de uma Análise no front, ele deve listá-los paginados e filtráveis por severidade, mostrando `arquivo:linha` e o texto como texto; sem Análise, mostrar o estado vazio; com falha de rede, erro com tentativa de novo; as telas novas passam no axe.
18. O documento OpenAPI `pipeline-v2` deve listar `abrir`, `gate` e `resultado` (e só rotas `/api/pipeline/v2`); o documento do front deve listar as duas rotas de leitura.
19. Quando a fatia fecha, o workspace deve ter `docs/contrato-gate-e-resultado.md` (corpo, respostas, códigos e a conversão de severidade do `consolidated.json`), os itens 1.1, 6 e a nota do item 8 de `docs/mudancas-template.md` atualizados para o que foi definido, e a issue correspondente aberta no template-ci.

## Testes
Todo teste leva a marca `E2` (formato por stack em `docs/agents/orchestration.md`, "Marca da fatia nos testes").
- **Domain** (`Esteira.Domain.Tests`): `Analise.Criar` e `ChaveDoTipo` (4, 15); `AvaliadorDoGate` com contagens, limites `null`, Modo `avisa`/`bloqueia`, `info`, `erro` de ferramenta × agente, lista vazia, Exceção simulada (1, 2, 3, 4); `EtapaFluxoEntity.Bloquear`, `IniciarExecucao` desde `bloqueada` e `AplicarStatusDaPipeline` sem efeito em `bloqueada` (2, 8, 10); estado da Entrega com Etapa `bloqueada` (11).
- **Application** (`Esteira.Application.Tests`, portas falsas): handlers do `gate` e do `resultado` por critério, incluindo o Atalho no gate (2), `production` sem bloqueio (8), substituição do mesmo job (6), erros do porteiro (5), publicação do evento com falha do publicador (11); `esteira-abrir` barrando `promocao` (9); consultas de leitura e a ordem dos Achados (12, 13).
- **Integration** (`Esteira.Integration.Tests`, PostgreSQL real, schema pelas migrations): índice único da `Analise` e substituição dos Achados; **corrida** de dois `gate` idênticos simultâneos com barreira (duas chamadas de verdade: uma Análise, nunca 500) e de `gate`/`resultado` contra o webhook na mesma Etapa (7); migration só cria tabelas e estado novo; leitura paginada dos Achados com `X-*` (13).
- **API/HTTP** (host de teste com **emissor JWKS falso**): 401/403 uniformes e cada 4xx do gate e do resultado (5), caminho feliz e bloqueio fim a fim com `409`, corpo sem `titulo`/`descricao` e sem `id_token` no log (14), corpo acima de 2 MB e acima dos limites (4), OpenAPI `pipeline-v2` e `v1` (18), flag `E2` desligada = `404` só na leitura (12) e gate funcionando (sem flag).
- **Front** (Vitest, `[E2]`): pill `Bloqueada`, painel com contadores e abas, tabela de Análises (Artefato e Destino), olho desativado ou ausente, diálogo de Achados paginado com filtro e estado vazio na própria tabela, texto escapado.
- **E2E + axe** (Playwright, `@E2`, API simulada tipada pelo OpenAPI): abrir a Entrega com Etapa bloqueada, ver contadores, abrir Análises e Achados; axe nas telas novas; sem botão de Exceção (16, 17).
- **Documentação** (19): conferida pelo `review` (arquivos e itens presentes); a issue do template-ci é aberta no fim, depois do `review`, com o link na mãe.
- **Segurança:** `risco: alto` → o `security` roda sobre a fatia inteira, com foco em: fail-closed do gate (nenhum caminho devolve 200 sem decisão gravada), texto de terceiro (XSS no front, injeção em log, tamanho), enumeração de Projeto e `info`/severidade desconhecida descartada em silêncio.
