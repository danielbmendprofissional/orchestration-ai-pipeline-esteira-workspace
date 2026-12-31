# Contrato do `esteira-gate` e do `esteira-resultado` (fatia E2)

Contrato que o template-ci (v3, jobs `esteira-gate` e `esteira-resultado`) deve implementar. Descreve o que a Esteira **faz hoje** (`esteira-api`, `PipelineV2Controller`). Documento OpenAPI: `pipeline-v2`. Decisões: ADR-0008, 0012, 0013, 0021, 0023. Spec: `specs/feature/entrega/03-analises-e-gate.md`.

Valem as regras gerais do `esteira-abrir` (`../template-ci/docs/contrato-pipeline-v2.md`): `Authorization: Bearer <id_token>` com `aud: esteira`, `Content-Type: application/json`, **qualquer resposta diferente de 200 reprova a pipeline** (fail-closed), sem bypass. Exceção única: `ESTEIRA_FALLBACK=true` (a própria Esteira, ADR-0025) não chama estas rotas.

Estas rotas **não têm feature flag**: um gate que responde 200 "por estar desligado" seria bypass. A flag `Features:E2` gateia só a leitura (seção "Leitura").

## Rotas

| Rota | Quando | Efeito |
|---|---|---|
| `POST /api/pipeline/v2/gate` | depois do stage `security`, antes do deploy | decide: libera ou bloqueia o deploy |
| `POST /api/pipeline/v2/resultado` | depois do deploy e das verificações (smoke, ZAP, rollout, agente de qa) | só registra; pode marcar a Etapa `bloqueada`, o que barra a próxima promoção |

Processos aceitos nas duas: `process=fluxo` com `env=qa` ou `env=production` (Atalho), e `process=promocao` com `env=hml` ou `env=production`. O Atalho também passa pelo gate. O `resultado` aceita ainda `process=liberacao` com `env=production` (smoke e ZAP passivo depois de ligar os flags, ADR-0023), mesmo com a Entrega já encerrada. Outra combinação: `422 pipeline.processo-nao-suportado`.

## Corpo (igual nas duas rotas)

```json
{ "process": "fluxo", "env": "qa", "entrega_id": "<guid>", "fluxo_id": "<guid>", "sha": "<40 hex minúsculos>",
  "projeto": "grupo/app-api", "pipeline_id": "2841",
  "analises": [
    { "fonte": "opengrep", "tipo": "ferramenta", "escopo": "artefato", "veredito": "reprovado",
      "achados": [ { "severidade": "high", "titulo": "SQL injection", "regra_id": "csharp.sqli",
                     "arquivo": "src/Repo.cs", "linha": 42, "descricao": "...", "trecho": "..." } ] },
    { "fonte": "agent-security", "tipo": "agente", "escopo": "artefato", "veredito": "aprovado",
      "custo_usd": 0.31, "achados": [] } ] }
```

- `projeto` tem de ser igual ao `project_path` do `id_token`; `entrega_id` e `fluxo_id` são GUIDs no formato `D`; `pipeline_id` é número inteiro positivo (texto).
- Análise: `fonte` (1–64, `[a-z0-9-]`; fonte desconhecida é aceita), `tipo` (`ferramenta` | `agente`), `escopo`, `veredito` (`aprovado` | `reprovado` | `erro`), `custo_usd` (opcional, ≥ 0, só informativo), `achados` (lista, pode ser vazia ou ausente).
- **`gate`:** `escopo` = `artefato` em toda Análise; `destino` não pode vir.
- **`resultado`:** `escopo` = `deploy` e `destino` (nome do Destino) obrigatório em toda Análise. Rollout e health entram como Análise com `veredito` e sem Achados.
- Achado: `severidade` (ver conversão abaixo), `titulo` (1–300), `regra_id` (até 200, opcional), `arquivo` (até 500, opcional), `linha` (≥ 1, opcional), `descricao` (até 2000, opcional), `trecho` (código no ponto do Achado, até 1000, opcional; o scanner o omite quando pode conter segredo, e o template só o envia nos 300 achados mais graves de cada ferramenta, para caber nos 2 MB).
- O reenvio do mesmo job (mesmo `fluxo` + ambiente + escopo + `fonte` + `destino` + `pipeline_id`) **substitui** a Análise e os Achados dela; nunca duplica.

### Limites de entrada

Corpo até **2 MB**; até **20 Análises** por chamada; até **2000 Achados** por Análise; cadeias acima dos tamanhos acima → `422 pipeline.corpo-invalido`, **sem gravar nada**. JSON ilegível ou vazio, campo obrigatório ausente, severidade desconhecida, `tipo`/`veredito`/`escopo` inválidos: o mesmo `422 pipeline.corpo-invalido`.

## Campo opcional `notas` (só no `esteira-resultado`, fatia E5)

Insumos do CI para as **Notas de entrega** (spec `specs/feature/entrega/08-notas-de-entrega.md`; o diff de endpoints, o diff de rotas e os links de screenshots do agente de qa). O job envia no `resultado` de `env` `qa` ou `hml`; o `gate` não o aceita.

```json
{ "...": "demais campos do corpo",
  "notas": {
    "endpoints": [ { "metodo": "GET", "caminho": "/api/v1/pedidos", "mudanca": "adicionado", "resumo": "Lista pedidos" } ],
    "rotas": [ { "caminho": "/pedidos", "mudanca": "alterado" } ],
    "screenshots": [ { "rota": "/pedidos", "url": "https://ci.exemplo/shots/pedidos.png" } ] } }
```

- **Formato:** `endpoints` `{ metodo, caminho, mudanca, resumo? }`; `rotas` `{ caminho, mudanca }`; `screenshots` `{ rota, url }`. `mudanca` ∈ `adicionado` | `alterado` | `removido` (minúsculas). `metodo`, `caminho` e `rota` não vazios, até 500 caracteres (`resumo` também). `url` só `https`, até 500 caracteres. Qualquer das três listas pode faltar (vale lista vazia).
- **Limites:** até **200** `endpoints`, **200** `rotas` e **20** `screenshots`.
- **Erro:** campo fora do formato ou dos limites, `mudanca` desconhecida, `url` que não é `https`, ou `notas` em `env` diferente de `qa`/`hml` → `422 pipeline.corpo-invalido`, o corpo **todo** é recusado e **nada** é gravado (nem as Análises). O `message` não repete o conteúdo.
- **Efeito:** o `InsumoDasNotas` do Fluxo é **substituído** (um por Fluxo, não por Fatia; última gravação vence, também com dois resultados simultâneos, sem erro). A decisão e a Etapa são as de sempre: o campo não muda nenhuma. Sem o campo, nada muda: um insumo anterior permanece e, se nunca houve, a seção "Mudanças técnicas" das Notas não aparece (`mudancasTecnicas: null` na leitura).
- **`Features:E5` desligada** (ou `Features:E4` desligada): o campo é aceito e **descartado**, sem erro e sem gravar (a Esteira se comporta como antes da E5).
- **Texto de terceiro:** gravado e devolvido como texto puro (sem HTML interpretado), nunca escrito em log.
- Publicado no documento OpenAPI `pipeline-v2` (`POST /api/pipeline/v2/resultado`, corpo com `notas`).

## Campo opcional `backup` (só no `esteira-resultado`, fatia X4)

O `pg_dump` que o template faz antes da migration de produção (spec `specs/feature/entrega/19-backups-pre-publicacao.md`; template-ci#6, ai-infra#3). O job envia no `resultado` de `env` `production` (`process` `promocao` ou `fluxo`, no Atalho); o `gate` não o lê. A Esteira só registra o que foi feito: não faz, guarda, apaga, baixa nem restaura o arquivo (o restore é manual, pelo MOR).

```json
{ "...": "demais campos do corpo",
  "backup": { "nome": "valuto-20261226-183000.dump", "local": "/backups/valuto/valuto-20261226-183000.dump" } }
```

- **Formato:** `nome` obrigatório, 1–200 caracteres em `[A-Za-z0-9._-]`; `local` obrigatório, 1–500 caracteres de texto puro (não só espaços, sem caractere de controle, inclusive quebra de linha). Projeto e versão vêm do Fluxo, nunca do corpo.
- **Erro:** `backup` fora do formato, ou em `env` diferente de `production` → `422 pipeline.corpo-invalido`, o corpo **todo** é recusado e **nada** é gravado (nem as Análises). O `message` não repete o conteúdo.
- **Efeito:** um backup por Fluxo, com a data do recebimento; outro `backup` do mesmo Fluxo **substitui** o anterior (última gravação vence, também com dois resultados simultâneos, sem erro). A decisão e a Etapa são as de sempre. Sem o campo, nada muda: um backup anterior permanece.
- **`Features:X4` desligada:** o campo é aceito e **descartado**, sem validar e sem gravar. Valor que não é um objeto (texto, número, lista) continua sendo corpo ilegível: `422 pipeline.corpo-invalido`.
- **Texto de terceiro:** `nome` e `local` nunca são escritos em log. A leitura não devolve `local`.
- Publicado no documento OpenAPI `pipeline-v2` (`POST /api/pipeline/v2/resultado`, corpo com `backup`).

## Conversão de severidade (`consolidated.json` → corpo)

O `consolidated.json` do scanner (`tools/security-scanner`, `Reporting/Finding.cs`) tem por achado `Tool`, `Severity`, `Title`, `RuleId`, `FilePath`, `Line`, `Description`. O `SECURITY_FAIL_ON` do `security/gate.yml` usa os mesmos nomes em inglês (`CRITICAL,HIGH`). O job agrupa por `Tool` e monta uma Análise por ferramenta:

| `consolidated.json` | Corpo da Esteira |
|---|---|
| `Tool` | `fonte` da Análise (minúsculas, `[a-z0-9-]`, ex.: `trivy-fs`) |
| `Severity` | `severidade` |
| `Title` | `titulo` |
| `RuleId` | `regra_id` |
| `FilePath` | `arquivo` |
| `Line` | `linha` |
| `Description` | `descricao` |
| `Snippet` | `trecho` |

Valores aceitos em `severidade`, sem diferenciar maiúsculas: `critical`, `high`, `medium`, `low`, `info`. Mapeiam para `critica`, `alta`, `media`, `baixa`, `info`. **Qualquer outro valor devolve `422 pipeline.corpo-invalido`** (a Esteira não descarta Achado em silêncio): o job converte antes de enviar (`CRITICAL` → `critical` etc.; severidade desconhecida do scanner vira erro do job, não `info`). `info` é guardado e mostrado, mas nunca conta para a Política.

`tipo` é `ferramenta` para o scanner e `agente` para `agent-code-review`, `agent-security`, `agent-qa`. `veredito`: `aprovado` sem Achado que viole, `reprovado` com Achado, `erro` quando a ferramenta não produziu relatório. O `.security-ignore` não vale fora do fallback: o job envia **todos** os Achados.

## Respostas

`200` nas duas rotas (só no `gate`, quando não bloqueia):

```json
{ "decisao": "liberado", "contagem": { "critica": 0, "alta": 0, "media": 2, "baixa": 1 } }
```

`decisao`: `liberado` (sem excesso) ou `avisou` (excesso, mas o Modo da Política é `avisa`). A contagem é por severidade **depois** das Exceções (as Exceções vigentes da E2b são descontadas pelo servidor, sem mudar o contrato) e não inclui `info`.

### Códigos de erro

Corpo de erro: `{ "errors": [ { "code", "message" } ] }` (ADR-0003). O `message` nunca repete `titulo` nem `descricao` dos Achados, nem o `id_token`.

| Status | `code` | Quando |
|---|---|---|
| 401 | `pipeline.token-invalido` | `id_token` ausente, inválido ou de outro `aud` |
| 403 | `pipeline.projeto-nao-reconhecido` | `projeto` diferente do `project_path` do token, ou Projeto inexistente/inativo (mesma recusa para os dois: sem enumeração) |
| 422 | `pipeline.corpo-invalido` | corpo fora do contrato ou dos limites; nada é gravado |
| 422 | `pipeline.processo-nao-suportado` | `process`/`env` não combinam (tabela acima) |
| 422 | `ambiente.desabilitado` | o Ambiente não está habilitado no Projeto |
| 422 | `gate.sem-analises` | `analises` vazia (também no `resultado`) |
| 409 | `pipeline.sem-entrega-aberta` | Entrega inexistente ou fechada, Fluxo fora da Entrega ou de outro Projeto |
| 409 | `pipeline.sem-artefato` | o Fluxo não tem SHA (quem o registra é o `esteira-abrir`; o gate nunca registra) |
| 409 | `pipeline.sha-diferente` | `sha` difere do registrado no Fluxo |
| 409 | `politica.nao-encontrada` | a Aplicação não tem Política para o Ambiente |
| 409 | `pipeline.conflito-de-gravacao` | gravação concorrente persistiu após 3 tentativas; repetir o job |
| 409 | `gate.bloqueado` | **só no `gate`**: a Política seria excedida com Modo `bloqueia`. O texto traz a contagem por severidade |
| 409 | `gate.analise-com-erro` | **só no `gate`**: Análise `tipo=ferramenta` com `veredito=erro` (a ferramenta não produziu relatório) |

Os 422 e 409 acima são os de `TipoErro.Failure` e `Conflict` do padrão da API. Nos dois bloqueios, as Análises e a decisão **são gravadas** (é a evidência da tela) e a Etapa vai para `bloqueada`.

## Regras de decisão

1. Conta os Achados por severidade (`info` fora), descontando os cobertos por Exceção vigente (E2b: tipo de Achado e Aplicação iguais, Ambiente marcado e validade não vencida).
2. Compara com os limites da Política de segurança da Aplicação naquele Ambiente (limite nulo = sem limite). Excesso com Modo `bloqueia` → bloqueado; com Modo `avisa` → `avisou`; sem excesso → `liberado`. Nesta fatia crítica e alta bloqueiam sempre (piso do cadastro).
3. **Só no `gate`**, fail-closed: `veredito=erro` de `tipo=ferramenta` bloqueia (`gate.analise-com-erro`). `erro` de `tipo=agente` só é registrado; quem bloqueia é a Política.
4. O `gate` vale também no **Atalho** (`fluxo` em `production`).
5. O `resultado` **só registra** (ADR-0021): responde `200` mesmo quando a Política seria violada. Em `qa` e `hml`, se seria bloqueado, a Etapa vai para `bloqueada` (motivo `resultado.bloqueado`) e a resposta é `200` com a `decisao` calculada. Em `production` o resultado **nunca bloqueia**: o excesso vira `avisou` e a Etapa não muda (ADR-0023; quem trata é o humano).
6. A Etapa só vai para `bloqueada` com a flag `Features:E1b` ligada (como o resto da escrita de Etapa); a decisão e as Análises são gravadas de qualquer modo. `Bloquear` só atua em Etapa `executando` ou `aguardando-aprovacao`; em outro estado é no-op (a resposta ao job não muda).
7. O que foi decidido na hora fica gravado (a Política pode mudar depois). Reenvio do mesmo job sobrescreve a decisão.
8. A publicação de `entrega.atualizada` (tempo real) é depois do commit; falha ao publicar nunca derruba o gate nem o resultado.
9. Os Achados são texto de terceiro: gravados e devolvidos como texto puro, nunca escritos em log (o log leva só contagens e ids). `custo_usd` é informativo: a Esteira não recusa por ele (o teto, `teto_custo_usd` do `esteira-abrir`, é imposto pelo runner).

## Erro novo do `esteira-abrir`

`409 pipeline.etapa-anterior-bloqueada`: `process=promocao` (`env` `hml` ou `production`) recusado quando alguma Etapa **anterior do mesmo Fluxo** está `bloqueada` (pelo `gate` ou pelo `resultado`). O Atalho (`fluxo` em `production`) não é barrado por isso (qa e hml ficam `puladas`); é barrado pelo gate de produção. Para sair do bloqueio: corrigir ou aceitar a Exceção e usar **Reexecutar** na Etapa (vale para `falhou` e para bloqueada por `gate.*`; bloqueada por `resultado.bloqueado` é liberada pela própria Exceção). A pipeline nova roda (o `esteira-abrir` devolve a Etapa a `executando` e gate/resultado são reavaliados com as Análises novas). O job só precisa tratar como qualquer 4xx do `esteira-abrir`: reprova a pipeline com a mensagem.

## Leitura (front, sessão, `Features:E2`)

Flag desligada: `404` só nestas rotas.

- `GET /api/v1/entregas/{entregaId}/fluxos/{fluxoId}/etapas/{etapa}/analises` (`etapa` = `qa`, `hml`, `prd`): `{ gate: { momento, decisao, motivo, contagem{critica,alta,media,baixa}, decididaEm } | null, analises: [{ id, escopo, fonte, tipo, veredito, destino, custoUsd, recebidaEm, contagem{critica,alta,media,baixa,info} }] }`. Mostra as Análises da última pipeline que gravou no Ambiente (maior `pipeline_id`). Etapa sem Análise: `analises: []`, `gate: null`. `etapa` fora de `qa`/`hml`/`prd`: `404 entrega.nao-encontrada`.
- `GET /api/v1/entregas/{entregaId}/fluxos/{fluxoId}/analises/{analiseId}/achados?severidade=` (paginado, ADR-0002, headers `X-*`): `[{ severidade, titulo, regraId, arquivo, linha, descricao, trecho }]`, da mais grave para a menos. `severidade` (`critica`, `alta`, `media`, `baixa`, `info`); outro valor: `analise.severidade-invalida`.
- Acesso: papel qualquer na Aplicação da Entrega ou MOR. Entrega, Fluxo ou Análise inexistente **ou** sem acesso: o mesmo `404 entrega.nao-encontrada`.
- `GET /api/v1/entregas/{id}` passa a devolver o estado de Etapa `bloqueada` (com `codigoFalha` = motivo). O estado da Entrega `bloqueada-ou-falha` inclui Etapa `bloqueada`.

## O que o template-ci precisa fazer (issue)

- Job `esteira-gate` depois do stage `security` e antes do deploy; job `esteira-resultado` depois do deploy e das verificações; ambos com o `id_token`, falha de rede = job vermelho, e fora do `ESTEIRA_FALLBACK=true`.
- Converter o `consolidated.json` como acima e montar uma Análise por ferramenta/agente.
- Deixar de decidir sozinho em projetos da Esteira-esquema: o `security-gate` local e o `.security-ignore` só valem no fallback.
- Documentar `teto_custo_usd` na resposta do `esteira-abrir` (pendência 8.1) e `pipeline.etapa-anterior-bloqueada`.
