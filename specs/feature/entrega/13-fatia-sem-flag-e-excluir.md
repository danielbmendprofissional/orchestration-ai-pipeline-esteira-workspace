# 13 — Fatia sem flag (travada na seleção) e Excluir Fatia Pronta para Entrega

risco: alto   <!-- migração de banco (tabela nova); operação destrutiva por papel (Aprovador de negócio/MOR); recusa abrir Entrega (trava de abertura) -->
flag: sim   <!-- `Features:E8`: desligado, a Esteira se comporta como na E7b (sem Excluir de Fatia Pronta, sem `comFlag`/`travada` nas linhas, abertura sem a regra da Fatia sem flag e sem a trava de limpeza). Só vale com `Features:E7b`, `Features:E4` e `Features:P1` ligados. Ligar em produção só junto da E8b (a trava só se destrava por ela) -->
preview: features/fatias — rota `/fatias` (aba "Prontas para Entrega")

## Contexto necessário
- CONTEXT-MAP.md (Fatia, Pronta para Entrega, Fatia sem flag, Excluir, Fatia de limpeza, Painel de Fatias, Entrega, Hotfix, Papéis)
- docs/adr/0025-refinamentos-nomes-fatia-sem-flag-e-travas.md ("Fatia sem flag", "Fatia de limpeza", "Lembrete de dívida", "Hotfix"), 0023-etapas-do-fluxo.md ("Excluir uma Fatia"), 0019-feature-flags-e-liberacao.md ("Cancelamento"), 0024-painel-de-fatias.md, 0022-fatias-aprovadas-e-fluxo-por-selecao.md, 0008, 0003-erros.md, 0027-hotfix-pedido-e-origem-da-correcao.md
- docs/agents/padrao-api.md (erros, permissões, flags, concorrência) · padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- specs/feature/entrega/12-aguardando-liberacao.md (Excluir de Fatia aguardando, `ExcluirFatia`, gaveta Excluir, sobreposição do banco no Painel) · 01-entrega-e-fluxo.md (`AbrirEntregaCommand`, `FatiaParaAbrir`) · 09-liberacao-e-flags.md (Fatia sem flag vira Liberada sozinha)
- specs/feature/painel/01-painel-de-fatias.md (instantâneo, estados, `flag:` da spec) · 02-review-e-aprovacao.md (`PreparadorDeDecisao`, leitura sem o instantâneo)
- docs/design/prototipos/prototipo-painel-fatias.html e README.md · docs/design/principios.md
- esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md

## Ideia
A `main` é cumulativa: o código de uma Fatia sem flag vai em qualquer Artefato, selecionada ou não (ADR-0025). A E8 dá à Esteira as duas pontas dessa regra, no que existe hoje:
- **Fatia sem flag é obrigatória na abertura.** A API recusa abrir Entrega cuja seleção deixe de fora uma Fatia sem flag Pronta para Entrega da Aplicação; o Painel passa a dizer, em cada linha, se a Fatia tem flag (`comFlag`) e se está **travada** (Pronta e sem flag).
- **Excluir uma Fatia Pronta para Entrega** (a saída que a ADR-0023 dá a quem não a quer mais): Aprovador de negócio ou MOR, motivo obrigatório, a Fatia fica **Excluída** e some da seleção na hora. Se **sem flag**, a Esteira **recusa abrir Entrega nova** da Aplicação enquanto a limpeza não for mergeada (o código ainda vai em todo Artefato); o hotfix segue permitido. Com flag o código fica inerte e **não bloqueia nada**.

Decisões desta fatia (as ADRs e as specs anteriores não as fecham):
- **A tela de seleção não existe ainda** (E1a, não mergeada; `AbrirEntregaCommand` ainda sem rota HTTP). A E8 entrega a **regra na API** e o atributo no Painel; **marcar e travar a caixa** na tela de Abertura é da E1a e fica como pendência nesta fatia (item `- [ ]` em `esteira-frontend/docs/PENDENCIAS.md`, ver Frontend). Depois da E1a a regra de API é a última linha de defesa e a caixa travada é só reflexo dela.
- **Tabela própria `FatiaExcluida`.** A `LiberacaoDaFatia` (E7/E7b) exige Entrega de origem; a Fatia Pronta ainda não tem. Quem exclui uma Fatia aguardando (E7b) continua gravando na `LiberacaoDaFatia`; quem exclui uma Pronta grava aqui. As duas se somam na sobreposição do Painel.
- **Excluir vale para Pronta com flag e sem flag.** A ADR-0023 diz "numa pronta para Entrega que não quer mais" sem distinguir; a diferença está só na trava de abertura (sem flag). Fatia sem flag **já Liberada** (passou por produção) não se exclui aqui: o código já está lá e a saída é uma Fatia comum de remoção.
- **A trava de abertura vale por Aplicação**, não por Projeto (a ADR diz "daquele Projeto"): o mapeamento Fatia → Projeto só nasce com a seleção da E1a, e travar a Aplicação inteira é o lado seguro. A E1a/E8b podem refinar para o Projeto sem mudar o contrato (o código de erro e a leitura ficam).
- **Quem destrava é a E8b.** A `FatiaExcluida` tem `LimpezaConcluidaEm` (nulo). Só a E8b o preenche, quando a Fatia `<código>-L` é mergeada. Até lá, com `Features:E8` ligada, a Aplicação com Fatia sem flag excluída não abre Entrega (exceto hotfix). Por isso o flag só vai a produção junto da E8b.
- **A E8 só registra.** Não cria a issue "Limpeza da Fatia", não cria a linha `<código>-L` no mapa, não mostra a aba "Limpeza pendente" nem o aviso/lembrete de dívida: **E8b**. A exclusão guarda motivo, nome e data para a E8b reaproveitar.
- **Pronta é lida do GitLab**, então Excluir relê a Fatia no mesmo padrão do `PreparadorDeDecisao` (sem o instantâneo de 60 s) antes de gravar, e a regra "obrigatória na abertura" usa a mesma leitura. GitLab indisponível: recusa (fail-closed, ADR-0008), nunca presume.

Fica de **fora** (e em qual fatia entra):
- Caixa pré-selecionada e travada na tela de Abertura, Conferência de escopo, tipo da mudança: **E1a**.
- Issue de limpeza, Fatia `<código>-L`, aba "Limpeza pendente", idade, prazo por Aplicação, lembrete de 30 dias, comentário semanal do bot, destravar a abertura: **E8b**.
- Excluir Fatia aguardando com flag (já é da E7b); Excluir Fatia Em Entrega (cancelar a Entrega primeiro, E6); reverter/absorver (E6).
- Fatia sem flag liberada sozinha ao chegar a produção (já é da E7: `LiberacaoDaFatia.SemFlag`).

## Dados
Migration (schema `esteira`), expand-only. **Tabela nova `FatiaExcluida`:**

| Campo | Regras |
|---|---|
| `Id`, `PublicId` | convenção do projeto (ADR-0014) |
| `AplicacaoId`, `CodigoFatia` | índice único (`AplicacaoId`, `CodigoFatia` em maiúsculas); uma exclusão por Fatia, nunca desfeita |
| `SemFlag` | bool; lido da spec (`flag: não`) no momento da exclusão |
| `ExcluidaEm`, `ExcluidaPorSub`, `ExcluidaPorNome`, `MotivoExclusao` | preenchidos juntos e uma vez; motivo de 10 a 2000 caracteres |
| `LimpezaConcluidaEm` | `timestamp?`, nulo; **só a E8b grava** |
| token de concorrência | `xmin` |

`Auditoria` (X1): categoria `Liberacao` (E7), sem categoria nova. Sem outra tabela nem coluna.

## Backend
`Esteira.Domain/Entregas` (`FatiaExcluidaEntity`: `Excluir`, `BloqueiaAbertura`), `Esteira.Application/Entregas/Liberacao` (`ExcluirFatiaProntaCommand` ou ramo do `ExcluirFatiaCommand` da E7b; `IControleDeFlags.ExcluirAsync` ganha o caminho da Pronta), `Esteira.Application/Entregas/Commands/Abrir` (regras da abertura), `Esteira.Application/Fatias` (`comFlag`, `travada`, sobreposição), `Esteira.Data` (migration, repositório, consulta de Prontas sem flag), `Esteira.Api/Controllers` (a rota de Excluir da E7b).

**Leitura do Painel (P1).** `FatiaLida` ganha `ComFlag` (do `flag:` da spec; spec ilegível ou `flag:` ausente conta **sim**, como o `CabecalhoDaSpec.Flag` já faz). `FatiaDoPainelDto` ganha `comFlag` e `travada` (= `ProntaParaEntrega` e sem flag, e não excluída). Sem `Features:E8`, os dois campos saem ausentes.

**Sobreposição (E7b).** `ListarFatiasHandler` carrega também as `FatiaExcluida` da Aplicação (uma consulta por Aplicação) e, para a Fatia que tem linha, devolve `Excluida` com `exclusao` (`excluidaPor`, `motivo`, `idadeDias`, `semFlag`, `bloqueiaAbertura`) e `permissoes.podeExcluir=false`. A Fatia **Pronta sem linha** ganha `permissoes.podeExcluir` quando a pessoa é Aprovador de negócio ou MOR da Aplicação (`OperacaoAplicacao.ExcluirFatia`, já existe) e a Fatia não consta de nenhum Fluxo de Entrega aberta. O instantâneo do Redis nunca recebe a sobreposição.

**Excluir (rota da E7b, estendida).** `POST /api/v1/aplicacoes/{aplicacaoId}/fatias/{codigoFatia}/excluir` `{motivo}` (sessão; `Features:E4`, `E7`, `E7b` e `E8` ligadas para o caminho novo — com `E8` desligada a Pronta responde como hoje, `409 liberacao.fatia-nao-aguarda`). Quando a Fatia não tem `LiberacaoDaFatia` e a leitura a diz **Pronta para Entrega**:
- relê a Fatia no GitLab (sem o instantâneo); confere papel (`ExcluirFatia`), motivo (10 a 2000) e que ela **não consta de Fluxo de Entrega aberta** (qualquer Entrega não terminada: concluída, cancelada ou superada deixam passar o que não foi liberado);
- grava a `FatiaExcluida` (estado novo, `SemFlag` lido da spec), audita, tudo na mesma transação; **não** mexe em `FlagDoAmbiente` (a Fatia nunca foi publicada);
- depois do commit, `FatiasAtualizadas` (se existir) para o Painel; falha do tempo real nunca desfaz a ação. Resposta `200` com `{codigoFatia, estado: "excluida", semFlag}`.

**Abertura da Entrega (`AbrirEntregaHandler`, só com `Features:E8`).** Antes de gravar qualquer coisa e depois de conferir papel e Projetos:
- lê as Fatias **Prontas sem flag** (e não excluídas) da Aplicação (mesma leitura do Painel, sem o instantâneo). A seleção (união das Fatias de todos os Fluxos) deve conter **todas**; a que faltar → `409 entrega.fatia-sem-flag-obrigatoria`, listando os códigos. Na seleção, `FatiaParaAbrir.ComFlag` de uma Fatia sem flag que veio como `true` é corrigido pela leitura (a API não confia no que o chamador declara) e a divergência vira `400 entrega.fatia-invalida`;
- Fatia **Excluída** na seleção → `409 entrega.fatia-excluida`;
- Aplicação com `FatiaExcluida` sem flag e `LimpezaConcluidaEm` nulo → `409 entrega.limpeza-pendente`, listando os códigos e o motivo; **o hotfix não passa por aqui** (ADR-0027) e segue permitido;
- Painel ou GitLab indisponíveis → recusa com o mesmo tipo de `gitlab.indisponivel` (`entrega.prontas-indisponiveis`), nunca abre às cegas.

**Erros (ADR-0003).** `403 liberacao.sem-permissao` (reaproveitado); `400 exclusao.motivo-invalido` (reaproveitado); `409 exclusao.fatia-nao-pronta` (a Fatia não está Pronta: em andamento, aguardando, liberada ou já excluída); `409 exclusao.fatia-em-entrega` (consta de Fluxo de Entrega aberta; cancele a Entrega antes); `409 exclusao.conflito` (corrida); `404` igual para Aplicação inexistente e sem papel de leitura; os de abertura acima.

**Auditoria (X1)**, categoria `Liberacao`, mesma transação: excluiu a Fatia Pronta (com motivo e `semFlag`) e, na abertura recusada pela trava, nada (recusa não é fato novo).

**Concorrência.** Caminhos de escrita: Excluir Fatia Pronta (`FatiaExcluida`); Abrir Entrega (cria `FluxoFatia` que referencia a Fatia); Excluir Fatia aguardando (E7b, `LiberacaoDaFatia`); decisão de Liberação da E7 (cria `LiberacaoDaFatia` para as Fatias da Entrega) e a **E8b**, que preenche `LimpezaConcluidaEm`. Índice único (`AplicacaoId`, `CodigoFatia`) em `FatiaExcluida` e o `xmin`. "Ler → decidir → gravar" do Excluir × Abrir (ele confere "não está em Fluxo aberto", a abertura confere "não está excluída") é serializado **por Aplicação** (lock consultivo transacional do PostgreSQL ou `FOR UPDATE` na linha da Aplicação, o mesmo nas duas operações). Excluir × Excluir, Excluir × Abrir (mesma Fatia) e Excluir × Excluir aguardando (E7b) aceitam uma e recusam a outra (`409 exclusao.conflito`, `exclusao.fatia-em-entrega` ou `entrega.fatia-excluida`), nunca `500` e nunca uma Entrega com Fatia excluída.

## Frontend
Feature `features/fatias/` (api service · domain service · pages · components; spartan/ui; texto pt-BR; tipos gerados do OpenAPI com `generate:api-types` depois da API; chave `E8` em `public/features.json`, nasce `false`). Segue `prototipo-painel-fatias.html`.
- **Linha da aba "Prontas para Entrega":** badge "Sem flag" (neutro) quando `comFlag=false` e o texto de apoio "Vai em toda Entrega e não pode ser desmarcada" quando `travada`; botão **Excluir** só com `permissoes.podeExcluir` (sem permissão a linha é só leitura, sem botão desativado enganoso).
- **Gaveta Excluir** (reaproveita `excluir-gaveta.component` da E7b): motivo obrigatório (10 a 2000, contador), foco no título ao abrir, `Esc` fecha, erro da API legível dentro da gaveta, um envio por clique; texto por caso: com flag, "A Fatia fica Excluída e o código segue inerte na `main`"; **sem flag**, "A Fatia fica Excluída e **nenhuma Entrega nova desta Aplicação abre** até a limpeza do código ser mergeada. Hotfix continua permitido." Ação aceita com recarga que falha não vira falha da ação (padrão da E7c).
- **Aba "Todas":** Fatia Excluída mostra badge "Excluída", motivo, quem e há quantos dias; se `bloqueiaAbertura`, aviso "Bloqueia abrir Entrega até a limpeza".
- **Preview:** cenários tipados pelo contrato: Aprovador de negócio com Fatia Pronta com flag, Pronta sem flag (travada) e Excluída sem flag em "Todas"; sem permissão (sem botões); erro `exclusao.fatia-em-entrega` na gaveta.
- Texto do GitLab (título) e motivo como texto interpolado, nunca `innerHTML`.
- **Pendência para a E1a** (linha `- [ ]` em `esteira-frontend/docs/PENDENCIAS.md`, no commit da E8): "Abertura por seleção: Fatia com `travada=true` vem marcada e sem como desmarcar; Fatia `excluida` não aparece; aviso quando a API devolver `entrega.limpeza-pendente` (E8)".

## Infra
N/A. Chave nova: `Features:E8` (ausente = desligado) e `E8` em `features.json`; nasce desligada em produção e só liga junto da E8b.

## Critérios (EARS)
1. Quando o Painel lista uma Fatia, a Esteira deve devolver `comFlag` (do `flag:` da spec, ausente ou ilegível = `true`) e `travada=true` só para a Fatia Pronta para Entrega, sem flag e não excluída.
2. Quando o Aprovador de negócio (ou o MOR) chama Excluir com `motivo` numa Fatia Pronta para Entrega (com ou sem flag) que não consta de Fluxo de Entrega aberta, a Esteira deve gravar a `FatiaExcluida` com motivo, nome, data e `SemFlag`, sem tocar em `FlagDoAmbiente`, auditar na mesma transação e devolver `200` com o estado `excluida`.
3. Quando a Fatia está Excluída, a Esteira deve mostrá-la como **Excluída** (aba "Todas") com `exclusao` e `podeExcluir=false`, nunca na aba "Prontas para Entrega" e nunca na seleção de Entrega nova.
4. Se a Fatia não está Pronta para Entrega (em andamento, aguardando, liberada, já excluída), a Esteira deve recusar Excluir com `409 exclusao.fatia-nao-pronta`, sem nada gravado.
5. Se a Fatia consta de Fluxo de uma Entrega aberta, a Esteira deve recusar Excluir com `409 exclusao.fatia-em-entrega`, dizendo que a Entrega precisa ser cancelada antes.
6. Se o motivo está ausente ou fora de 10 a 2000 caracteres, a Esteira deve recusar com `400 exclusao.motivo-invalido`; sem o papel (Aprovador de negócio ou MOR), `403 liberacao.sem-permissao`; Aplicação inexistente ou sem papel de leitura, `404` igual.
7. Se o GitLab não responde na releitura da Fatia, a Esteira deve recusar Excluir sem gravar nada, com o erro de indisponibilidade (`gitlab.indisponivel`), nunca presumir a Fatia Pronta.
8. Quando uma Entrega é aberta, a Esteira deve exigir na seleção **todas** as Fatias Prontas sem flag (e não excluídas) da Aplicação, recusando a que faltar com `409 entrega.fatia-sem-flag-obrigatoria` com a lista dos códigos; uma Fatia sem flag declarada `ComFlag=true` pelo chamador deve ser recusada com `400 entrega.fatia-invalida`.
9. Se a seleção traz uma Fatia Excluída, a Esteira deve recusar a abertura com `409 entrega.fatia-excluida`.
10. Enquanto existe `FatiaExcluida` sem flag com `LimpezaConcluidaEm` nulo na Aplicação, a Esteira não deve abrir Entrega nova dela (`409 entrega.limpeza-pendente`, com os códigos e o motivo); a Fatia excluída **com** flag não deve bloquear nada; o pedido de hotfix e a Entrega do hotfix devem seguir permitidos.
11. Se o Painel ou o GitLab não respondem na abertura, a Esteira deve recusar com `entrega.prontas-indisponiveis`, sem gravar Entrega, Fluxo nem Ação.
12. Se duas requisições simultâneas competem (Excluir × Excluir, Excluir × Abrir Entrega com a mesma Fatia, Excluir Pronta × Excluir aguardando da E7b), a Esteira deve aceitar uma e recusar a outra (`409`), nunca `500` e nunca uma Entrega aberta que contenha Fatia excluída.
13. Enquanto `Features:E8` está desligada (ou `E7b`, `E4`, `P1`), a Esteira deve se comportar como na E7b: sem `comFlag`/`travada`/`exclusao`, Pronta sem poder de Excluir (`409 liberacao.fatia-nao-aguarda`), abertura sem as regras 8 a 11, e o front sem badge, sem botão e sem aviso.
14. Quando a tela recebe a aba "Prontas para Entrega", o front deve mostrar o badge "Sem flag" e o texto de apoio nas Fatias travadas e o botão Excluir só com `podeExcluir`; a gaveta deve exigir o motivo antes de habilitar o botão, trazer o aviso de bloqueio quando a Fatia é sem flag, enviar a ação uma vez por clique e mostrar o erro da API dentro dela.
15. Quando a ação é aceita pela API e só a recarga da lista falha, o front não deve tratar como falha da ação.

## Testes
Marca `E8` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio (xUnit):** `FatiaExcluidaEntity.Excluir` (motivo 10–2000, campos gravados uma vez) e `BloqueiaAbertura` (sem flag e sem `LimpezaConcluidaEm`) (2, 6, 10); migration expand-only (tabela e índice único).
- **Aplicação:** leitura `comFlag`/`travada` com spec `flag: não`, ausente e ilegível (1); sobreposição (3) e `permissoes` (6, 13); Excluir com GitLab e repositórios falsos (2, 4–7); regras da abertura com Prontas sem flag, selecionada ou não, `ComFlag` mentido, Excluída, limpeza pendente com/sem flag, hotfix e indisponibilidade (8–11).
- **Integração (PostgreSQL real):** corridas com barreira: Excluir × Excluir, Excluir × Abrir com a mesma Fatia, Excluir Pronta × Excluir aguardando (12); `GET /fatias` contra o banco (1, 3); `AbrirEntrega` recusada não grava Entrega nem Fluxo (8–11).
- **API (HTTP):** `404`/`403`/`400`/`409` da rota e contrato OpenAPI (2, 4–6, 13).
- **Front (Vitest + testing-library):** badge, texto de apoio e botão por permissão, gaveta (foco, `Esc`, erro, motivo, aviso sem flag, um envio por clique), recarga que falha após ação aceita (14, 15), flag desligada (13).
- **E2E + axe:** o cenário de preview "Aprovador de negócio" abre a aba "Prontas para Entrega", exclui uma Fatia sem flag e vê "Excluída" em "Todas" (`axe` sem violações na gaveta).
