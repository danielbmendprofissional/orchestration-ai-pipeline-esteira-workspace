# 14 — Limpeza pendente: aba, idade e prazo por Aplicação, issue da exclusão de Fatia aguardando e comentário semanal do bot

risco: alto   <!-- migração de banco (coluna na Aplicação e na LiberacaoDaFatia); escrita nova no GitLab (cria issue e comenta nela); processo em segundo plano novo (lembrete semanal); edição de configuração por Aplicação -->
flag: sim   <!-- `Features:E8b`: desligada, a Esteira se comporta como na E8/E7b (sem a aba "Limpeza pendente", sem `vencida`, sem issue na exclusão de Fatia aguardando, sem prazo no cadastro, sem lembrete). Só vale com `Features:E8`, `Features:E7b` e `Features:A1` ligados -->
preview: features/fatias — rota `/fatias` (aba "Limpeza pendente"); features/aplicacoes — rota `/aplicacoes/:id` (aba Cadastro, prazo da limpeza)
base: workspace@6671fad · esteira-api@733257c · esteira-frontend@8ee6671 · 2026-12-21

## Contexto necessário
- CONTEXT-MAP.md (Fatia, Excluída, Fatia de limpeza, Limpeza pendente, Painel de Fatias, Aguardando liberação, Aplicação, Papéis)
- docs/adr/0025-refinamentos-nomes-fatia-sem-flag-e-travas.md ("Fatia de limpeza", "Lembrete de dívida (nunca bloqueia)"), 0023-etapas-do-fluxo.md ("Excluir uma Fatia"), 0024-painel-de-fatias.md (aba Limpeza pendente), 0019-feature-flags-e-liberacao.md, 0021-esteira-autoridade-do-processo.md (a Esteira só cria a issue de pedido), 0008, 0003-erros.md
- docs/agents/padrao-api.md (erros, permissões, flags, concorrência) · padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- specs/feature/entrega/13-fatia-sem-flag-e-excluir.md (**já na `main`**: `FatiaExcluida`, `IssueDeLimpezaDto`, `DestinoDaLimpeza`, `IPedidoDeLimpeza`, `PedirLimpezaHandler`, `AvisosDeAbertura.Limpezas`, `ExclusaoDaFatiaDto`) · 12-aguardando-liberacao.md (`LiberacaoDaFatia`, `ExcluirFatiaHandler`, idade "há N dias") · 12-abertura-por-selecao.md · 10-tela-da-liberacao.md
- specs/feature/aplicacoes/02-teto-de-custo-dos-agentes.md (modelo de campo de configuração por Aplicação: coluna, rota `PUT`, campo no cadastro) · 03-endurecimento-do-cadastro.md ("o prazo da limpeza fica com a E8b")
- docs/design/prototipos/prototipo-painel-fatias.html (aba Limpeza pendente, cenários `excl`) e README.md · docs/design/principios.md
- esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md (inclui "`gitlabBase` no `APP_RUNTIME_CONFIG`", da E8)

## Ideia
A exclusão de Fatia gera uma **dívida**: o código segue na `main` até a Fatia `<código>-L` ser mergeada. A E8 entregou a ponta que **bloqueia** (Fatia Pronta sem flag excluída) e a issue de pedido. A E8b entrega a ponta que **cobra** (ADR-0025, "Lembrete de dívida (nunca bloqueia)"):
- **Aba "Limpeza pendente"** no Painel: toda Fatia **Excluída** cuja linha `<código>-L` ainda não está `feito` no mapa, com a idade ("limpeza pendente há N dias"), o motivo, quem excluiu e o link da issue. Junta as duas origens: `FatiaExcluida` (E8, Pronta excluída) e `LiberacaoDaFatia` em `excluida` (E7b, aguardando excluída).
- **Prazo por Aplicação** (padrão 30 dias, 7 a 365): coluna na Aplicação, campo no cadastro. Passado o prazo, a Fatia aparece **em destaque** (`vencida`) na aba e no filtro "Vencidas"; vale também para a Fatia em **Aguardando liberação** (a idade dela já existe desde a E7b; ganha só o destaque).
- **Issue de limpeza da exclusão de Fatia aguardando** (a E7b só registrava; a E8 criou a da Pronta): a Esteira cria a issue `Limpeza da Fatia <código>` também aí, com o mesmo texto e o mesmo reenvio idempotente.
- **Comentário semanal do bot na issue de limpeza**, depois do prazo: um lembrete por Fatia por semana, enquanto a linha `<código>-L` não estiver `feito` e a issue estiver aberta. Nunca bloqueia nada.

Decisões desta fatia (as ADRs e as specs anteriores não as fecham):
- **O prazo por Aplicação entra aqui** (o mapa deixava em aberto; a A1b o reservou). Coluna `PrazoLimpezaDias` na `Aplicacao`, `int` não nulo, padrão 30, de 7 a 365; edição pelo MOR (a mesma permissão do teto de custo, `EditarTetoCusto`) e auditada.
- **O que é "pendente"** é derivado, nunca gravado: Fatia Excluída (qualquer das duas tabelas) cuja linha `<código>-L` não existe ou não está `feito` no mapa, a mesma regra do `AvisosDeAbertura.Limpezas` (E8). Não há `LimpezaConcluidaEm`; quando a `-L` fica `feito`, a Fatia sai da aba sozinha e continua Excluída em "Todas".
- **O comentário semanal vale só para Fatia excluída _com_ flag.** A sem flag já é cobrada por algo mais forte (bloqueia a Abertura do Projeto, E8); a ADR trata o lembrete como dívida sem bloqueio. A Fatia em Aguardando liberação **não** tem issue (nada foi excluído): para ela só o destaque `vencida`, sem comentário.
- **Idempotência do comentário** pelo marcador `<!-- esteira-limpeza:<CÓDIGO>:<AAAA-Www> -->` (semana ISO) no corpo, conferido nas notas da issue antes de comentar (o mesmo padrão do `esteira-acao:<chave>` da P2b); falhou o GitLab, a passada pula a Fatia e tenta na seguinte. Nada novo no banco para o lembrete.
- **Processo em segundo plano** `LembreteDeLimpezaService` (`Esteira.Messaging`, como `ReconciliacaoDaProducaoService`): cadência `Limpeza:IntervaloDoLembreteMinutos` (padrão 360), um escopo por passada, passada que falha nunca derruba o host; só age com `Features:E8b`.
- **A issue do ramo aguardando** guarda o número em coluna nova nullable `LiberacaoDaFatia.IssueDeLimpezaNumero` (expand-only). Exclusões da E7b **anteriores** à E8b ficam sem issue: a Fatia aparece com `podePedirLimpeza` e o reenvio ("Pedir a limpeza de novo") as cobre, sem backfill automático.
- **Reenvio** (`POST .../limpeza`, E8) passa a aceitar os dois ramos: acha a linha em `FatiaExcluida` ou, senão, a `LiberacaoDaFatia` excluída.
- **Sem aviso novo na Abertura**: o aviso de limpezas pendentes do Projeto (E1a/E8) já existe; a E8b só acrescenta `idadeDias` e `vencida` nos itens dele.

Fica de **fora** (e em qual fatia entra):
- Bloqueio de Abertura por Fatia sem flag excluída, `FatiaExcluida`, issue da exclusão de Pronta, Excluir Fatia Pronta: **E8** (feito). Excluir Fatia aguardando: **E7b** (feito; só a issue é nova aqui).
- E-mail ou caixa "Aguardando você" para limpeza vencida: **E3b**.
- Disparar ou programar a limpeza pela Esteira, escrever spec ou linha `<código>-L`: nunca (ADR-0021; é do `/fatia`).
- Comentário em Fatia sem flag excluída, ou em Aguardando liberação: fora (decisão acima).
- Painel de divergências de flag: pendência própria (E7).

## Dados
Migration (schema `esteira`), expand-only, em três mudanças aditivas:

| Tabela | Mudança |
|---|---|
| `Aplicacao` | coluna `PrazoLimpezaDias` `int` não nula, **default 30** (as linhas existentes ficam em 30); `CHECK` de 7 a 365 |
| `LiberacaoDaFatia` | coluna `IssueDeLimpezaNumero` `long?` (nulo = sem issue: exclusão anterior à E8b ou GitLab falhou) |
| — | nenhuma tabela nova; `FatiaExcluida` não muda |

`Auditoria` (X1): categoria `Liberacao` para o pedido da issue do ramo aguardando; categoria da Aplicação (A1) para a edição do prazo. Sem categoria nova. O comentário do bot **não** é auditado (não é fato de negócio; fica na issue).

## Backend
`Esteira.Domain/Aplicacoes` (`AplicacaoEntity.DefinirPrazoLimpeza`), `Esteira.Domain/Entregas` (`LiberacaoDaFatiaEntity.RegistrarIssueDeLimpeza`), `Esteira.Application/Aplicacoes/Commands/DefinirPrazoLimpeza` (novo, no modelo do `DefinirTetoCusto`), `Esteira.Application/Entregas/Liberacao` (`ExcluirFatiaHandler` ramo aguardando, `PedirLimpezaHandler` dois ramos, `LembreteDeLimpeza` novo), `Esteira.Application/Fatias` (`SobreposicaoDaLiberacao`, `PainelDtos`), `Esteira.Application/Entregas/Queries/Abertura` (`LimpezaPendenteDto`), `Esteira.Application/Interfaces/Integracoes/IGitLab` (`ListarNotasDaIssueAsync`, `ComentarIssueAsync`), `Esteira.Data` (migration, repositórios), `Esteira.Messaging/LembreteDeLimpezaService`, `Esteira.Api/Controllers/AplicacoesController` (prazo).

**Prazo (cadastro).** `PUT /api/v1/aplicacoes/{id}/prazo-limpeza` `{prazoDias}` (inteiro de 7 a 365; ausente ou nulo restaura 30), com `Features:A1` e `Features:E8b`; permissão igual à do teto de custo (MOR, `EditarTetoCusto`; o implementador confirma a operação em `OperacaoAplicacao`/`PermissoesAplicacao` e **reaproveita** em vez de criar outra). Devolve `{prazoDias}`; a leitura da Aplicação (`ObterAplicacaoQuery`) e o DTO de cadastro ganham o campo. Erros: `400 aplicacao.prazo-limpeza-invalido` (fora de 7 a 365 ou não inteiro), `403`/`404` como as rotas vizinhas. Auditoria na categoria da Aplicação, antes → depois.

**Leitura do Painel.** `ExclusaoDaFatiaDto` (E8) ganha `limpezaPendente` (bool), `vencida` (bool; `idadeDias > prazo`), `prazoDias`. A Fatia **Aguardando liberação** (`LiberacaoDaFatiaDto`, E7b) ganha `vencida` e `prazoDias`. A `LiberacaoDaFatia` em `excluida` passa a ser devolvida como `Excluida` com o mesmo `exclusao` da E8 (`excluidaPor`, `motivo`, `idadeDias` desde `ExcluidaEm`, `semFlag`, `issueDeLimpeza`, `podePedirLimpeza`), de modo que a aba lê uma forma só. `limpezaPendente` sai do mesmo leitor do mapa que a E8 usa em `AvisosDeAbertura.Limpezas` (linha `<código>-L` ausente ou não `feito`); o instantâneo do Redis nunca recebe a sobreposição. Painel indisponível segue como a E8 (recusa, nunca presume). O prazo vem da Aplicação da Fatia (uma consulta por Aplicação, junto das exclusões).

**Excluir Fatia aguardando (E7b), estendido.** Depois do commit da exclusão, **fora da transação**, o `ExcluirFatiaHandler` chama `IPedidoDeLimpeza.PedirAsync` (E8) e grava `LiberacaoDaFatia.IssueDeLimpezaNumero` + auditoria, **no mesmo desenho do ramo da Pronta**: falha do GitLab nunca desfaz a exclusão; resposta `200` com `issueDeLimpeza` nulo e o reenvio disponível. Só com `Features:E8b` e `Features:E8`; sem elas a resposta é a da E7b.

**Reenvio (E8), estendido.** `POST /api/v1/aplicacoes/{aplicacaoId}/fatias/{codigoFatia}/limpeza`: procura a `FatiaExcluida`; se não há, a `LiberacaoDaFatia` em `excluida`; se nenhuma, `404 exclusao.nao-encontrada`. Mesmas regras de idempotência (número já gravado → devolve; senão procura a issue aberta pelo título antes de criar; corrida → o vencedor decide, nunca `500`). Com `E8` desligada continua `404`.

**Lembrete semanal.** `LembreteDeLimpeza.ExecutarAsync` (chamado pelo `LembreteDeLimpezaService`), por Aplicação com `Features:E8b`:
1. lista as `FatiaExcluida` **com flag** com `IssueDeLimpezaNumero` e `idadeDias > PrazoLimpezaDias`; e as `LiberacaoDaFatia` em `excluida` **com flag** na mesma condição (as sem flag ficam de fora);
2. descarta as cuja linha `<código>-L` está `feito` no mapa e as cuja issue está fechada (`ListarIssuesAsync`, existente);
3. para cada uma, lê as notas da issue (`ListarNotasDaIssueAsync`, novo) e, se não há o marcador `<!-- esteira-limpeza:<CÓDIGO>:<AAAA-Www> -->` da semana ISO corrente, comenta (`ComentarIssueAsync`, novo): "A limpeza da Fatia `<código>` está pendente há N dias (prazo de P dias). Rode `/fatia <código>-L` nesta issue." + o marcador;
4. falha do GitLab em uma Fatia é registrada e pula só aquela; GitLab ou Painel fora na passada: pula a Aplicação, nunca presume.
Nunca fecha issue, nunca cria linha no mapa, nunca bloqueia.

**IGitLab (novos).** `ListarNotasDaIssueAsync(grupoCaminho, projetoId, iid)` → corpos das notas (paginado por dentro; `404` → `gitlab.issue-nao-encontrada`; `401/403` → `gitlab.sem-permissao`; o resto → `gitlab.indisponivel`). `ComentarIssueAsync(grupoCaminho, projetoId, iid, corpo)` → id da nota (mesmos erros). O corpo vai como texto, nunca interpolado de entrada de usuário sem o limite do motivo (`PainelErros.Cortar`).

**Abertura (E1a/E8).** `LimpezaPendenteDto` ganha `idadeDias` e `vencida`; nada novo bloqueia (`bloqueia` segue da E8).

**Concorrência.** Caminhos de escrita: edição do prazo (`Aplicacao`, token de concorrência já existente da entidade); Excluir aguardando × reenvio (gravação de `LiberacaoDaFatia.IssueDeLimpezaNumero`, `xmin`); reenvio × reenvio nos dois ramos; comentário do lembrete (idempotente por marcador no GitLab). Corridas: Excluir aguardando × Excluir aguardando (já é E7b), reenvio × reenvio (uma issue só) e edição do prazo × edição do prazo aceitam uma e recusam a outra (`409 aplicacao.conflito` na edição; `409 exclusao.conflito` no reenvio), nunca `500`. Lembrete × lembrete (duas réplicas ou duas passadas): no máximo **um comentário por Fatia por semana ISO**: o marcador é conferido logo antes de comentar e a corrida residual é fechada com lock consultivo do PostgreSQL por Fatia (`pg_try_advisory_lock`; sem o lock, a Fatia é pulada na passada).

## Frontend
Feature `features/fatias/` (api service · domain service · pages · components; spartan/ui; texto pt-BR; tipos gerados do OpenAPI com `generate:api-types` depois da API; chave `E8b` em `public/features.json`, nasce `false`) e `features/aplicacoes/` (campo do prazo, no modelo do teto de custo). Segue `prototipo-painel-fatias.html` (aba `limpeza`, cenários `excl`, `dias`).
- **Aba "Limpeza pendente"** (com `E8b` ligada e `E8`): lista as Fatias com `exclusao.limpezaPendente`, com a coluna **Idade** ("há N dias"), motivo, quem excluiu e o link da issue (`gitlabBase` do `APP_RUNTIME_CONFIG`; sem a chave mostra só `#número`, a pendência da E8 continua valendo). Contador na aba. Vazia: "Nenhuma limpeza pendente".
- **Destaque `vencida`** (aba Limpeza pendente e **Aguardando liberação**): badge "Vencida há N dias" além do prazo da Aplicação, com o prazo no texto de apoio; nunca só cor (ícone e texto). **Filtro "Vencidas"** nas duas abas.
- **Linha excluída sem issue:** o botão **Pedir a limpeza de novo** (`podePedirLimpeza`, E8) aparece também para a exclusão da Fatia aguardando.
- **Gaveta Excluir (E7b):** depois do sucesso mostra o link da issue de limpeza, ou o aviso e o reenvio quando `issueDeLimpeza` é nulo (mesmo componente da E8); o texto de confirmação passa a dizer "A Esteira cria a issue de limpeza".
- **Cadastro da Aplicação:** campo **Prazo da limpeza (dias)** (7 a 365, padrão 30) com ajuda "Depois deste prazo a Fatia excluída fica em destaque e o bot lembra na issue toda semana", salvar e erro legíveis; só o papel que edita o teto de custo vê o botão.
- **Abertura (E1a):** o item de "Limpezas pendentes do Projeto" mostra "há N dias" e o badge "Vencida", sem mudar o que bloqueia.
- **Preview:** cenários tipados pelo contrato: aba com Fatia vencida e dentro do prazo, com e sem issue (reenvio); Aguardando liberação vencida; cadastro com prazo; erro de prazo inválido.
- Texto do GitLab (título) e motivo como texto interpolado, nunca `innerHTML`.

## Infra
Chaves novas: `Features:E8b` (ausente = desligado), `E8b` em `features.json`, `Limpeza:IntervaloDoLembreteMinutos` (padrão 360). **Pré-requisito de execução:** o token do GitLab da Esteira precisa de **escopo para comentar em issue** do workspace (o `api` que a E8 já exige para criar issue basta; se for um token mais restrito, o implementador **para** e pede ao humano a issue para o `ai-infra`, `docs/agents/melhoria-orquestracao.md`, sem contornar). Nada no `template-ci`.

## Critérios (EARS)
1. Quando a Fatia está Excluída (de `FatiaExcluida` ou de `LiberacaoDaFatia` em `excluida`) e a linha `<código>-L` não existe ou não está `feito` no mapa, o Painel deve devolvê-la com `exclusao.limpezaPendente=true`, `idadeDias` contado desde a exclusão e o link da issue, e a aba "Limpeza pendente" deve listá-la.
2. Quando a linha `<código>-L` fica `feito`, a Fatia deve sair da aba "Limpeza pendente" sem outra ação na Esteira, e continuar Excluída em "Todas".
3. Enquanto `idadeDias` da exclusão (ou da publicação, na Fatia em Aguardando liberação) é maior que `PrazoLimpezaDias` da Aplicação, o Painel deve marcar a Fatia como `vencida` e o front deve mostrar o destaque "Vencida há N dias" (ícone e texto) e o filtro "Vencidas"; dentro do prazo, não.
4. Quando o MOR define o prazo da limpeza de 7 a 365 dias, a API deve gravá-lo na Aplicação, auditar antes → depois e devolver `200`; sem prazo ou nulo restaura 30; fora do intervalo ou não inteiro, recusar com `400 aplicacao.prazo-limpeza-invalido`; sem o papel, `403`; Aplicação inexistente ou sem papel de leitura, `404` igual.
5. Quando o Aprovador de negócio (ou o MOR) exclui uma Fatia em Aguardando liberação, a Esteira deve, depois do commit, criar a issue `Limpeza da Fatia <código>` (rótulo `ready-for-human`, motivo, quem excluiu, links), gravar o número em `LiberacaoDaFatia.IssueDeLimpezaNumero`, auditar e devolvê-lo na resposta; se o GitLab falha, manter a Fatia Excluída, devolver `200` com `issueDeLimpeza` nulo e permitir o reenvio.
6. Quando o reenvio (`POST .../limpeza`) é chamado numa Fatia excluída de qualquer das duas origens sem issue, a Esteira deve criar a issue uma única vez (procurando pelo título antes) e devolver a existente se já houver; sem Fatia excluída, `404 exclusao.nao-encontrada`.
7. Quando a Fatia excluída **com flag** passa do prazo, tem issue aberta e a linha `<código>-L` não está `feito`, o bot deve comentar na issue de limpeza uma vez por semana ISO, com o marcador `<!-- esteira-limpeza:<CÓDIGO>:<AAAA-Www> -->`; se a semana já tem o marcador, não deve comentar de novo.
8. Enquanto a Fatia excluída é sem flag, ou está em Aguardando liberação, ou a issue está fechada, ou a linha `<código>-L` está `feito`, ou ainda está dentro do prazo, o bot não deve comentar; o lembrete nunca deve fechar issue, criar linha no mapa, nem bloquear nada.
9. Se o GitLab falha ao listar notas ou comentar numa Fatia, o lembrete deve registrar a falha e seguir com as demais; se o GitLab ou o Painel estão fora na passada, deve pular a Aplicação, sem presumir.
10. Se duas requisições ou passadas simultâneas competem (Excluir aguardando × reenvio, reenvio × reenvio, edição do prazo × edição do prazo, lembrete × lembrete), a Esteira deve aceitar uma e recusar a outra (`409` onde há resposta), nunca `500`, nunca duas issues e nunca dois comentários na mesma semana ISO da mesma Fatia.
11. Enquanto `Features:E8b` está desligada (ou `E8`, `E7b`, `A1`), a Esteira deve se comportar como na E8/E7b: sem `limpezaPendente`, `vencida` nem `prazoDias`, exclusão de Fatia aguardando sem issue, rota do prazo com `404`, lembrete parado, e o front sem aba, filtro, campo nem badge novos.
12. Quando o front recebe a aba "Limpeza pendente", deve listar as Fatias com idade, motivo, quem, link da issue (ou `#número` sem `gitlabBase`) e contador, o estado vazio "Nenhuma limpeza pendente", o botão "Pedir a limpeza de novo" só com `podePedirLimpeza` e o envio de uma vez por clique; quando a ação é aceita e só a recarga falha, não deve tratar como falha da ação.
13. Quando a tela de Abertura (E1a) lista as limpezas pendentes do Projeto, deve mostrar a idade e o badge "Vencida" quando for o caso, sem mudar o que bloqueia (só a Fatia sem flag, E8).
14. Quando o MOR edita o prazo no cadastro, o front deve validar de 7 a 365, mostrar o erro da API legível, salvar uma vez por clique e não mostrar o campo editável a quem não tem o papel.

## Testes
Marca `E8b` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio (xUnit):** `AplicacaoEntity.DefinirPrazoLimpeza` (7–365, nulo restaura 30) (4); `LiberacaoDaFatiaEntity.RegistrarIssueDeLimpeza` (idempotente, conflito com outro número) (5, 6); migration expand-only (default 30, `CHECK`, coluna nula).
- **Aplicação:** sobreposição com as duas origens, `limpezaPendente` com `-L` ausente, pendente e `feito`, `vencida` no limite do prazo (dia do prazo não vence), Aguardando vencida (1–3); `DefinirPrazoLimpeza` (4); `ExcluirFatiaHandler` ramo aguardando com `IPedidoDeLimpeza` dublê: cria, falha do GitLab, reenvio (5, 6); `LembreteDeLimpeza` com `IGitLab` dublê: comenta, já tem o marcador da semana, semana nova, sem flag, aguardando, issue fechada, `-L` `feito`, dentro do prazo, falha numa Fatia e GitLab fora (7–9); `LimpezaPendenteDto` com `idadeDias`/`vencida` (13); tudo com flag desligada (11).
- **Integração (PostgreSQL real):** corridas com barreira: Excluir aguardando × reenvio, reenvio × reenvio nos dois ramos, edição do prazo × edição do prazo, lembrete × lembrete com duas instâncias (um comentário só) (10); `GET /fatias` contra o banco com exclusões das duas tabelas (1, 2); migration aplicada sobre dados da E7b/E8; contrato OpenAPI.
- **API (HTTP):** `404`/`403`/`400`/`409` da rota do prazo e do reenvio (4, 6, 11).
- **Front (Vitest + testing-library):** aba, filtro e destaque por permissão e por flag; reenvio; recarga que falha após ação aceita; campo do prazo (validação, erro da API, papel); Abertura com idade e badge; flag desligada (1–3, 11–14).
- **E2E + axe:** o cenário de preview abre a aba "Limpeza pendente", vê a Fatia vencida, pede a limpeza de novo e edita o prazo no cadastro (`axe` sem violações na aba, na gaveta e no campo novo).
