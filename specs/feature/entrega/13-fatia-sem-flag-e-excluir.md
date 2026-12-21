# 13 — Excluir Fatia Pronta para Entrega: sair da seleção travada, pedir a limpeza e bloquear a Abertura do Projeto até ela ser feita

risco: alto   <!-- migração de banco (tabela nova); operação destrutiva por papel (Aprovador de negócio/MOR); escrita nova no GitLab (cria issue); recusa abrir Entrega de um Projeto (trava de abertura) -->
base: workspace@34ba9ca · esteira-api@d28084d · esteira-frontend@5b80e4a · 2026-12-21
flag: sim   <!-- `Features:E8`: desligado, a Esteira se comporta como na E7b/E1a (sem Excluir de Fatia Pronta, sem `exclusao` nas linhas, abertura sem a trava por exclusão). Só vale com `Features:E7b`, `Features:E1a`, `Features:E4` e `Features:P1` ligados -->
preview: features/fatias — rota `/fatias` (aba "Prontas para Entrega")

## Contexto necessário
- CONTEXT-MAP.md (Fatia, Pronta para Entrega, Fatia sem flag, Excluir, Fatia de limpeza, Painel de Fatias, Entrega, Hotfix, Papéis)
- docs/adr/0025-refinamentos-nomes-fatia-sem-flag-e-travas.md ("Fatia sem flag", "Fatia de limpeza", "Lembrete de dívida", "Hotfix"), 0023-etapas-do-fluxo.md ("Excluir uma Fatia"), 0019-feature-flags-e-liberacao.md ("Cancelamento"), 0024-painel-de-fatias.md, 0021 (a Esteira só cria a issue de pedido), 0022-fatias-aprovadas-e-fluxo-por-selecao.md, 0008, 0003-erros.md, 0027-hotfix-pedido-e-origem-da-correcao.md
- docs/agents/padrao-api.md (erros, permissões, flags, concorrência) · padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- specs/feature/entrega/12-aguardando-liberacao.md (Excluir de Fatia aguardando, `ExcluirFatia`, gaveta Excluir, sobreposição do banco no Painel) · 12-abertura-por-selecao.md (**já na `main`**: Fatia sem flag obrigatória e travada, `flag`/`entregaId` no Painel, `AvisosDeAbertura.Limpezas`, `entrega.projeto-com-limpeza-pendente`) · 01-entrega-e-fluxo.md (`AbrirEntregaCommand`, `FatiaParaAbrir`) · 09-liberacao-e-flags.md (Fatia sem flag vira Liberada sozinha)
- specs/feature/painel/01-painel-de-fatias.md (instantâneo, estados, `flag:` da spec) · 02-review-e-aprovacao.md (`PreparadorDeDecisao`, leitura sem o instantâneo)
- docs/design/prototipos/prototipo-painel-fatias.html e README.md · docs/design/principios.md
- esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md

## Ideia
A `main` é cumulativa: o código de uma Fatia sem flag vai em qualquer Artefato, selecionada ou não (ADR-0025). A **E1a já entregou** a ponta da seleção (Fatia sem flag Pronta vem marcada e travada na tela e é obrigatória na API: `entrega.fatia-sem-flag-obrigatoria`; o Painel já devolve `flag`, `dependeDe` e `entregaId`). A E8 entrega a **saída** que a ADR dá a essa trava: **Excluir uma Fatia Pronta para Entrega**.
- O Aprovador de negócio (ou o MOR) exclui a Fatia Pronta (com ou sem flag), **fora de Entrega aberta**, com **motivo** obrigatório e o nome dele registrado.
- A Fatia vira **Excluída**: sai da aba Prontas, deixa de ser obrigatória e a seleção **destrava na hora**.
- A Esteira **cria a issue "Limpeza da Fatia <código>"** no workspace, rótulo `ready-for-human`, com o motivo e os links (ADR-0023, passo 3). Ela só cria a issue: a linha `<código>-L` no mapa e a spec são do `/fatia` rodado nessa issue (ADR-0021).
- Se a Fatia é **sem flag**, a Esteira **recusa abrir Entrega nova que toque o Projeto dela** até a linha `<código>-L` ficar `feito` (o código ainda vai em todo Artefato); o hotfix segue permitido. Com flag o código fica inerte e **não bloqueia nada**.

Decisões desta fatia (as ADRs e as specs anteriores não as fecham):
- **A issue de limpeza é da E8** (o mapa a punha na E8b). Sem ela a trava não tem saída: a linha `<código>-L` nasce da issue. A E8b fica com a aba "Limpeza pendente", idade, lembrete de 30 dias, prazo por Aplicação e comentário semanal do bot; a linha dela no mapa é ajustada junto com esta spec.
- **Tabela própria `FatiaExcluida`.** A `LiberacaoDaFatia` (E7/E7b) exige Entrega de origem; a Fatia Pronta ainda não tem. Quem exclui uma Fatia aguardando (E7b) continua gravando na `LiberacaoDaFatia`; quem exclui uma Pronta grava aqui. As duas se somam na sobreposição do Painel.
- **Excluir vale para Pronta com flag e sem flag, só fora de Entrega aberta.** A ADR-0023 diz "numa pronta para Entrega que não quer mais" sem distinguir; a diferença está só na trava de abertura (sem flag). Fatia numa Entrega aberta sai dela antes (cancelamento da E6); excluí-la no meio do Fluxo mexeria em Artefato e SHA em andamento. Fatia sem flag **já Liberada** não se exclui aqui: o código já está em produção e a saída é uma Fatia comum de remoção.
- **Flag desconhecido não exclui.** Fatia cuja spec não deixa saber se tem flag (`FlagConhecido=false`, como a E1a já trata) é recusada com `422 exclusao.flag-desconhecido`: a regra de bloqueio depende disso.
- **A trava vale por Projeto** (a ADR diz "daquele Projeto"; a E1a já mapeia Fatia → Projeto pelos Repositórios). Não há `LimpezaConcluidaEm`: quem destrava é a linha `<código>-L` `feito` no mapa, como a E1a já lê. A leitura `AvisosDeAbertura.Limpezas` ganha as exclusões sem flag cuja linha `<código>-L` ainda não existe no mapa; a recusa é a mesma `entrega.projeto-com-limpeza-pendente`.
- **Issue fora da transação.** A exclusão é gravada e confirmada; só depois a Esteira chama o GitLab. Se falha, a Fatia fica Excluída com `issueDeLimpeza: null` e a tela oferece "Pedir a limpeza de novo"; o reenvio é idempotente (procura a issue pelo título antes de criar).
- **A E8 não mexe em `FatiaExcluida` depois de gravada**: nunca desfeita, e continua Excluída mesmo com a limpeza `feito`.
- **Pronta é lida do GitLab**, então Excluir relê a Fatia no mesmo padrão do `PreparadorDeDecisao` (sem o instantâneo de 60 s) antes de gravar. GitLab indisponível: recusa (fail-closed, ADR-0008), nunca presume.
- **Hotfix:** o pedido e a Entrega do hotfix são da E3c (ainda não existem). Quando existirem, a Abertura do hotfix **não aplica** esta trava; nada de hotfix aqui.

Fica de **fora** (e em qual fatia entra):
- Seleção travada na tela, `fatia-sem-flag-obrigatoria`, Conferência de escopo e aviso de limpeza pendente na Abertura: **E1a** (feito).
- Aba "Limpeza pendente", idade, prazo por Aplicação, lembrete de 30 dias, comentário semanal do bot: **E8b**. A issue de limpeza da exclusão de Fatia **com flag aguardando** (a E7b não a criou): também **E8b**.
- Excluir Fatia aguardando com flag (já é da E7b); Excluir Fatia em Entrega aberta (cancelar a Entrega primeiro, E6); reverter/absorver (E6).
- Fatia sem flag liberada sozinha ao chegar a produção (já é da E7: `LiberacaoDaFatia.SemFlag`).

## Dados
Migration (schema `esteira`), expand-only. **Tabela nova `FatiaExcluida`:**

| Campo | Regras |
|---|---|
| `Id`, `PublicId` | convenção do projeto (ADR-0014) |
| `AplicacaoId`, `CodigoFatia` | índice único (`AplicacaoId`, `CodigoFatia` em maiúsculas); uma exclusão por Fatia, nunca desfeita |
| `SemFlag` | bool; lido da spec (`flag: não`) no momento da exclusão |
| `IssueDeLimpezaNumero` | `long?`; número da issue criada no workspace; nulo se o GitLab falhou |
| `ExcluidaEm`, `ExcluidaPorSub`, `ExcluidaPorNome`, `MotivoExclusao` | preenchidos juntos e uma vez; motivo de 10 a 2000 caracteres |
| token de concorrência | `xmin` |

`Auditoria` (X1): categoria `Liberacao` (E7), sem categoria nova. Sem outra tabela nem coluna.

## Backend
`Esteira.Domain/Entregas` (`FatiaExcluidaEntity`: `Excluir`, `BloqueiaAbertura`), `Esteira.Application/Entregas/Liberacao` (`ExcluirFatiaProntaCommand` ou ramo do `ExcluirFatiaCommand` da E7b; `IControleDeFlags.ExcluirAsync` ganha o caminho da Pronta), `Esteira.Application/Entregas/Commands/Abrir` e `Queries/Abertura` (Fatia excluída fora da seleção, `AvisosDeAbertura.Limpezas`), `Esteira.Application/Fatias` (sobreposição), `Esteira.Application/Interfaces/Integracoes/IGitLab` (`CriarIssueAsync`), `Esteira.Data` (migration, repositório), `Esteira.Api/Controllers` (a rota de Excluir da E7b).

**Leitura do Painel.** Nada de `comFlag`/`travada` novos: a E1a já devolve `flag` por Fatia (a "travada" é Pronta + `flag=false`, derivada no front).

**Sobreposição (E7b).** `SobreposicaoDaLiberacao` carrega também as `FatiaExcluida` da Aplicação (uma consulta por Aplicação) e, para a Fatia que tem linha, devolve `Excluida` com `exclusao` (`excluidaPor`, `motivo`, `idadeDias`, `semFlag`, `issueDeLimpeza` com número e link, ou nulo) e `permissoes.podeExcluir=false`. A Fatia **Pronta sem linha**, com `flag` conhecido e `entregaId` nulo, ganha `permissoes.podeExcluir` quando a pessoa é Aprovador de negócio ou MOR (`OperacaoAplicacao.ExcluirFatia`). O instantâneo do Redis nunca recebe a sobreposição.

**Excluir (rota da E7b, estendida).** `POST /api/v1/aplicacoes/{aplicacaoId}/fatias/{codigoFatia}/excluir` `{motivo}` (`Features:E4`, `E7`, `E7b` e `E8` ligadas para o caminho novo; com `E8` desligada a Pronta responde como hoje, `409 liberacao.fatia-nao-aguarda`). Quando a Fatia não tem `LiberacaoDaFatia` e a leitura a diz **Pronta para Entrega**:
- relê a Fatia no GitLab (sem o instantâneo); confere papel (`ExcluirFatia`), motivo (10 a 2000), `flag` conhecido e que ela **não consta de Fluxo de Entrega aberta** (concluída, cancelada ou superada deixam passar o que não foi liberado);
- grava a `FatiaExcluida` (`SemFlag` lido da spec), audita, tudo na mesma transação; **não** mexe em `FlagDoAmbiente` (a Fatia nunca foi publicada);
- **depois do commit**, cria a issue (`IGitLab.CriarIssueAsync`, novo) no projeto do workspace: título `Limpeza da Fatia <código>`, rótulo `ready-for-human`, descrição com o motivo, quem excluiu, os links da spec e das MRs (os da gaveta do Painel) e a instrução "rode `/fatia <código>-L` nesta issue"; grava `IssueDeLimpezaNumero`. Não cria spec, linha no mapa nem branch. Falha do GitLab não desfaz a exclusão;
- depois do commit, `FatiasAtualizadas` (se existir) para o Painel; falha do tempo real nunca desfaz a ação. Resposta `200` com `{codigoFatia, estado: "excluida", semFlag, issueDeLimpeza}`.

**Reenvio da issue.** `POST /api/v1/aplicacoes/{aplicacaoId}/fatias/{codigoFatia}/limpeza` (mesma permissão e flags): se `IssueDeLimpezaNumero` é nulo, procura issue aberta com o título (para não duplicar) e cria só se não achar; se já há número, devolve a existente.

**Abertura da Entrega (E1a, só com `Features:E8`).** Em `AberturaDeEntrega` e `ObterAberturaQuery`:
- Fatia com `FatiaExcluida` **não conta como Pronta**: não é selecionável (`entrega.fatia-nao-pronta`, o código da E1a), não entra em "sem flag obrigatória" e não aparece na leitura da Abertura nem na Conferência;
- `AvisosDeAbertura.Limpezas` devolve também as Fatias excluídas **sem flag** cuja linha `<código>-L` não existe no mapa ou não está `feito`, com `bloqueia: true`, pelos Projetos dos Repositórios da Fatia; a escrita recusa com `entrega.projeto-com-limpeza-pendente` quando a seleção toca um desses Projetos. Excluída **com** flag: só aviso de dívida;
- Painel ou GitLab indisponíveis seguem como a E1a já faz (recusa, nunca abre às cegas).

**Erros (ADR-0003).** `403 liberacao.sem-permissao` (reaproveitado); `400 exclusao.motivo-invalido` (reaproveitado); `422 exclusao.flag-desconhecido`; `409 exclusao.fatia-nao-pronta` (a Fatia não está Pronta: em andamento, aguardando, liberada ou já excluída); `409 exclusao.fatia-em-entrega` (consta de Fluxo de Entrega aberta; cancele a Entrega antes); `409 exclusao.conflito` (corrida); `404` igual para Aplicação inexistente e sem papel de leitura (e `404` do reenvio com `E8` desligada); os de abertura são os da E1a.

**Auditoria (X1)**, categoria `Liberacao`, mesma transação: excluiu a Fatia Pronta (com motivo e `semFlag`) e o pedido da issue de limpeza (número); na abertura recusada pela trava, nada (recusa não é fato novo).

**Concorrência.** Caminhos de escrita: Excluir Fatia Pronta (`FatiaExcluida`); Abrir Entrega (a reserva das Fatias da E1a); Excluir Fatia aguardando (E7b, `LiberacaoDaFatia`); reenvio da issue (grava `IssueDeLimpezaNumero`). Índice único (`AplicacaoId`, `CodigoFatia`) em `FatiaExcluida` e o `xmin`; reenvio × reenvio: uma issue só (procura antes, e a linha guarda o número). "Ler → decidir → gravar" do Excluir × Abrir (ele confere "não está em Fluxo aberto", a abertura confere "não está excluída") é serializado **por Aplicação**, com o mesmo bloqueio que a abertura da E1a já usa (o código atual decide; sem migração a mais). Excluir × Excluir, Excluir × Abrir (mesma Fatia) e Excluir × Excluir aguardando (E7b) aceitam uma e recusam a outra (`409 exclusao.conflito`, `exclusao.fatia-em-entrega` ou `entrega.fatia-nao-pronta`), nunca `500` e nunca uma Entrega com Fatia excluída.

## Frontend
Feature `features/fatias/` (api service · domain service · pages · components; spartan/ui; texto pt-BR; tipos gerados do OpenAPI com `generate:api-types` depois da API; chave `E8` em `public/features.json`, nasce `false`). Segue `prototipo-painel-fatias.html`.
- **Linha da aba "Prontas para Entrega":** a Fatia sem flag (`flag=false`) que a E1a já marca e trava na seleção ganha o botão **Excluir** só com `permissoes.podeExcluir` (a Fatia com flag também, quando Pronta e fora de Entrega); sem permissão a linha é só leitura, sem botão desativado enganoso.
- **Gaveta Excluir** (reaproveita `excluir-gaveta.component` da E7b): motivo obrigatório (10 a 2000, contador), foco no título ao abrir, `Esc` fecha, erro da API legível dentro da gaveta, um envio por clique; texto por caso: com flag, "A Fatia fica Excluída e o código segue inerte na `main`. A Esteira cria a issue de limpeza."; **sem flag**, "A Fatia fica Excluída, a seleção destrava e **nenhuma Entrega nova que toque o Projeto abre** até a limpeza ser feita. A Esteira cria a issue de limpeza. Hotfix continua permitido." Ação aceita com recarga que falha não vira falha da ação (padrão da E7c).
- **Depois do sucesso:** a gaveta mostra o link da issue de limpeza; com `issueDeLimpeza` nulo, mostra o aviso e o botão **Pedir a limpeza de novo** (reenvio).
- **Aba "Todas":** Fatia Excluída mostra badge "Excluída", motivo, quem, há quantos dias e o link da issue; se sem flag e a limpeza não está `feito`, o aviso "Bloqueia abrir Entrega do Projeto até a limpeza".
- **Abertura (E1a):** a Fatia excluída some da tabela e da pré-seleção travada; o aviso de limpeza pendente que a E1a já tem diz qual Fatia excluída bloqueia e linka a issue. Sem pendência nova em `PENDENCIAS.md`: a E1a já está na `main`.
- **Preview:** cenários tipados pelo contrato: Aprovador de negócio com Fatia Pronta com flag, Pronta sem flag e Excluída sem flag em "Todas" (com e sem issue); sem permissão (sem botões); erro `exclusao.fatia-em-entrega` na gaveta; Abertura bloqueada por Fatia excluída.
- Texto do GitLab (título) e motivo como texto interpolado, nunca `innerHTML`.

## Infra
N/A no `template-ci` e no infra compartilhado. Chave nova: `Features:E8` (ausente = desligado) e `E8` em `features.json`. **Pré-requisito de execução:** o token do GitLab que a Esteira usa precisa do escopo de criar issue no workspace; se não tiver, o implementador **para** e pede ao humano a issue para o `ai-infra` (`docs/agents/melhoria-orquestracao.md`), sem contornar.

## Critérios (EARS)
1. Quando o Aprovador de negócio (ou o MOR) chama Excluir com `motivo` numa Fatia Pronta para Entrega (com ou sem flag) que não consta de Fluxo de Entrega aberta, a Esteira deve gravar a `FatiaExcluida` com motivo, nome, data e `SemFlag`, sem tocar em `FlagDoAmbiente`, auditar na mesma transação e devolver `200` com o estado `excluida`.
2. Quando a exclusão é gravada, a Esteira deve criar no workspace a issue `Limpeza da Fatia <código>` com o rótulo `ready-for-human`, o motivo, quem excluiu e os links da spec e das MRs, guardar o número e devolvê-lo na resposta; não deve criar spec, linha no mapa nem branch.
3. Se o GitLab falha ao criar a issue, a Esteira deve manter a Fatia Excluída, devolver `200` com `issueDeLimpeza` nulo e permitir o reenvio (`POST .../limpeza`), que deve criar a issue uma única vez e devolver a existente se já houver.
4. Quando a Fatia está Excluída, a Esteira deve mostrá-la como **Excluída** (aba "Todas") com `exclusao` e `podeExcluir=false`, nunca na aba "Prontas para Entrega" e nunca na seleção de Entrega nova (`entrega.fatia-nao-pronta`); a seleção deve destravar na hora, sem a Fatia obrigatória.
5. Se a Fatia não está Pronta para Entrega (em andamento, aguardando, liberada, já excluída), a Esteira deve recusar Excluir com `409 exclusao.fatia-nao-pronta`, sem nada gravado; se consta de Fluxo de Entrega aberta, `409 exclusao.fatia-em-entrega`, dizendo que a Entrega precisa ser cancelada antes.
6. Se o motivo está ausente ou fora de 10 a 2000 caracteres, a Esteira deve recusar com `400 exclusao.motivo-invalido`; sem o papel (Aprovador de negócio ou MOR), `403 liberacao.sem-permissao`; Aplicação inexistente ou sem papel de leitura, `404` igual; se não é possível saber se a Fatia tem flag, `422 exclusao.flag-desconhecido`.
7. Se o GitLab não responde na releitura da Fatia, a Esteira deve recusar Excluir sem gravar nada, com o erro de indisponibilidade (`gitlab.indisponivel`), nunca presumir a Fatia Pronta.
8. Enquanto existe Fatia **sem flag** excluída cuja linha `<código>-L` não existe no mapa ou não está `feito`, a Esteira deve recusar a abertura de Entrega que toque o Projeto dela com `entrega.projeto-com-limpeza-pendente` (dizendo a Fatia e linkando a issue), e a leitura da Abertura deve devolver o aviso com `bloqueia: true`; Entrega que não toca o Projeto deve abrir normalmente.
9. Quando a linha `<código>-L` fica `feito`, a Abertura que toca o Projeto deve voltar a ser aceita, sem outra ação na Esteira; a Fatia excluída **com** flag nunca deve bloquear a abertura (só aviso de dívida); o pedido de hotfix e a Entrega do hotfix (E3c) devem seguir permitidos.
10. Se duas requisições simultâneas competem (Excluir × Excluir, Excluir × Abrir Entrega com a mesma Fatia, Excluir Pronta × Excluir aguardando da E7b, reenvio × reenvio), a Esteira deve aceitar uma e recusar a outra (`409`), nunca `500`, nunca uma Entrega aberta que contenha Fatia excluída e nunca duas issues.
11. Enquanto `Features:E8` está desligada (ou `E1a`, `E7b`, `E4`, `P1`), a Esteira deve se comportar como na E7b/E1a: Pronta sem poder de Excluir (`409 liberacao.fatia-nao-aguarda`), sem `exclusao`, rota de reenvio com `404`, abertura sem a trava por exclusão, e o front sem botão novo nem aviso.
12. Quando a tela recebe a aba "Prontas para Entrega", o front deve mostrar o botão Excluir só com `podeExcluir`; a gaveta deve exigir o motivo antes de habilitar o botão, trazer o aviso de bloqueio quando a Fatia é sem flag, enviar a ação uma vez por clique, mostrar o erro da API dentro dela e, no sucesso, mostrar o link da issue de limpeza.
13. Se a API devolve `issueDeLimpeza` nulo, a gaveta deve mostrar o aviso e o botão **Pedir a limpeza de novo**; quando a ação é aceita e só a recarga da lista falha, o front não deve tratar como falha da ação.

## Testes
Marca `E8` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio (xUnit):** `FatiaExcluidaEntity.Excluir` (motivo 10–2000, campos gravados uma vez) (1, 6); migration expand-only (tabela e índice único).
- **Aplicação:** sobreposição e `permissoes` (4, 6, 11); Excluir com GitLab e repositórios falsos (1, 5–7); issue criada, falha do GitLab e reenvio idempotente com `IGitLab` dublê (2, 3); `AvisosDeAbertura.Limpezas` com Fatia excluída sem `-L`, com `-L` pendente e `feito`, com flag, Projeto tocado e não tocado (8, 9); Abertura tratando a excluída como não Pronta (4).
- **Integração (PostgreSQL real):** corridas com barreira: Excluir × Excluir, Excluir × Abrir com a mesma Fatia, Excluir Pronta × Excluir aguardando, reenvio × reenvio (10); `GET /fatias` contra o banco (4); abertura recusada não grava Entrega nem Fluxo (8); contrato OpenAPI.
- **API (HTTP):** `404`/`403`/`400`/`409`/`422` da rota e do reenvio (1, 5, 6, 11).
- **Front (Vitest + testing-library):** botão por permissão, gaveta (foco, `Esc`, erro, motivo, aviso sem flag, um envio por clique, link da issue, reenvio), recarga que falha após ação aceita, Fatia Excluída em "Todas", flag desligada (4, 11–13).
- **E2E + axe:** o cenário de preview "Aprovador de negócio" abre a aba "Prontas para Entrega", exclui uma Fatia sem flag, vê "Excluída" em "Todas" e a Abertura destravada/bloqueada (`axe` sem violações na gaveta e nas telas alteradas).
