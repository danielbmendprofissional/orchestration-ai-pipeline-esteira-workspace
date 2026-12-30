# 12 — Aguardando liberação: liberar depois (sem smoke nem ZAP) e excluir

risco: alto   <!-- o bot dispara pipeline `flag` que altera o ConfigMap e reinicia pods em produção; migração de banco (colunas novas); papel (Aprovador de negócio/MOR) em operação que expõe feature ao usuário e em operação destrutiva (Excluir) -->
base: workspace@12c9d48 · esteira-api@0491cb6 · esteira-frontend@4cd7e6f · 2026-12-19
flag: sim   <!-- `Features:E7b`: desligado, a Esteira se comporta como na E7/E7c (sem aba, sem Liberar depois, sem Excluir; rotas novas respondem 404). Só vale com `Features:E7` e `Features:P1` ligados -->
preview: features/fatias — rota `/fatias` (aba "Aguardando liberação")

## Excluir na tela da Entrega (30/12/2026)

O botão **Excluir** da Liberação abre uma gaveta com as Fatias com flag em `aguardando` (liberada em parte não entra), o motivo e a confirmação; chama a rota de excluir, uma vez por Fatia. Só ativa depois da decisão da Liberação e com `permissoes.podeExcluir`.

## Contexto necessário
- CONTEXT-MAP.md (Liberação, Feature flag, Fatia, Aguardando liberação, Painel de Fatias, Excluir, Papéis, Ação do bot)
- docs/adr/0019-feature-flags-e-liberacao.md ("Cancelamento"), 0023-etapas-do-fluxo.md ("Fatias aguardando liberação", "Excluir uma Fatia"), 0024-painel-de-fatias.md (abas e linha), 0025-refinamentos-nomes-fatia-sem-flag-e-travas.md ("Dependência entre Projetos", "Lembrete de dívida", "Flags"), 0010 (Ações do bot), 0003-erros.md
- docs/agents/padrao-api.md (erros, permissões, flags, concorrência) · padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- specs/feature/entrega/09-liberacao-e-flags.md (`LiberacaoDaFatia`, `FlagDoAmbiente`, `IControleDeFlags`, trava de dependência, Ação `AplicarFlags`, `esteira-abrir` `flag`) · 10-tela-da-liberacao.md (gaveta Liberar, Desligar, Reaplicar) · 11-cancelamento-e-rollback.md (Rollback devolve Fatias a `aguardando`; trava "em rollback")
- specs/feature/painel/01-painel-de-fatias.md (instantâneo, abas, derivação de estado, `Features:P1`)
- docs/design/prototipos/prototipo-painel-fatias.html e prototipo-aguardando.html e README.md · docs/design/principios.md

## Pré-requisito de execução
Nenhum no `template-ci`: o processo `flag` (job `flag`, sem smoke nem ZAP) já existe e a E7 já o usa na Ação `AplicarFlags` (Desligar e Reaplicar). A Fatia liberada depois **reaproveita essa Ação**; nenhuma mudança no template.

## Ideia
Depois da decisão da E7, as Fatias que o aprovador não marcou ficam **Aguardando liberação**: em produção, flag desligado, sem lugar na tela para decidir depois. A E7b dá esse lugar, a aba **Aguardando liberação** do Painel de Fatias (ADR-0024), com as duas saídas da ADR-0023:
- **Liberar** a Fatia em outro momento, **sem smoke nem ZAP** (esses recursos são do Fluxo; liberar assim é conta e risco de quem escolhe e fica registrado com o nome dele);
- **Excluir** a Fatia (Cancelamento da ADR-0019): motivo obrigatório, a Fatia fica **Excluída**, o flag segue desligado e a limpeza vira Fatia (E8b).

Decisões desta fatia (as ADRs e as specs anteriores não as fecham):
- **Liberar depois reaproveita a Ação `AplicarFlags`** (processo `flag`): o banco grava `Ligado=true` e `aplicando`, a Fatia vai a `liberando`, e o fim da pipeline a leva a `liberada` (ou `falha-ao-liberar`). Não existe Ação nova nem tipo novo. A marca de que foi liberada **por esse caminho** é `LiberacaoDaFatia.LiberadaDepois=true`.
- **Liberar depois não reabre a Entrega.** A Entrega de origem já está `concluida` (a E7 a encerrou na decisão). O estado dela passa a considerar só as Fatias da **decisão original** (`LiberadaDepois=false`); uma liberação posterior que falha aparece na Fatia e no menu, nunca vira `bloqueada-ou-falha` na Entrega.
- **Mesmas travas e mesma regra de papel da E7:** trava de dependência por Projeto (a mesma Fatia no Projeto de que o outro depende já `liberada` ou na mesma chamada, e a Fatia `api + frontend` liga a API e depois o front na mesma ação, na ordem certa); o Atalho não pula a trava; quem abriu a Entrega de origem não libera, exceto o MOR com motivo (autoaprovação marcada); Aprovador de negócio ou MOR. Fatia `api + frontend` só é liberável com os dois Fluxos publicados (já garantido: a `LiberacaoDaFatia` só nasce quando todos concluem a produção).
- **Excluir só vale para Fatia `aguardando` com flag**, de uma Aplicação em que a pessoa é Aprovador de negócio ou MOR. Fatia `liberada` precisa ser desligada antes (Desligar da E7 a devolve a `aguardando`). Excluir Fatia **sem flag** é da **E8**. Não há destino reverter/absorver aqui: o código já está em produção, então a única saída é a limpeza.
- **A E7b só registra a exclusão.** Não cria a issue "Limpeza da Fatia <código>", não cria linha `<código>-L` e não bloqueia abertura de Entrega (Fatia com flag desligado e inerte não bloqueia): isso é a **E8b**, que parte de `LiberacaoDaFatia.Estado=excluida` ainda sem issue. A exclusão guarda o motivo e o nome para a E8b reaproveitar.
- **Efeito do Rollback (E6) e da Excluída:** o Rollback devolve a Fatia a `aguardando`, e ela entra no menu como qualquer outra. Fatia `excluida` nunca volta ao menu nem à seleção de Entrega nova.
- **Painel:** o instantâneo do GitLab continua sem cópia (P1). A Esteira **sobrepõe** ao estado lido o estado da `LiberacaoDaFatia` do banco: `aguardando` → **Aguardando liberação**; `liberando`, `liberada` e `falha-ao-liberar` → **Liberada**; `excluida` → **Excluída**. Sem isso, toda Fatia publicada continuaria na aba "Prontas para Entrega" (a MR dela está mergeada).
- **Idade:** o menu mostra "há N dias" desde a publicação (`LiberacaoDaFatia.CriadaEm`). Destaque depois do prazo, prazo configurável por Aplicação, lembrete e comentário do bot: **E8b**.

Fica de **fora** (e em qual fatia entra):
- Excluir Fatia **sem flag**, a aba "Limpeza pendente", a issue "Limpeza da Fatia", a Fatia `<código>-L`, a trava de abertura de Entrega e o lembrete de 30 dias: **E8** e **E8b**.
- Cancelamento de Fluxo/Entrega e Rollback (reverter/absorver, `CancelamentoDeFatia`): **E6** (a Fatia devolvida por ele ao menu é só consumida aqui).
- Smoke ou ZAP ao liberar depois: nunca (ADR-0023).
- Seleção em lote no menu (liberar várias Fatias de uma vez): uma Fatia por vez; o conjunto continua sendo a decisão da Entrega (E7/E7c).
- Aba "Em Entrega" e "Limpeza pendente" do Painel: E1a e E8b.

## Dados
Migration (schema `esteira`), expand-only:

| Tabela / campo | Regras |
|---|---|
| `LiberacaoDaFatia.Estado` | ganha `excluida` (texto kebab-case; o `check` do banco passa a aceitá-lo) |
| `LiberacaoDaFatia.CriadaEm` | data em que a Fatia ficou aguardando (a publicação); linhas existentes recebem a data da decisão ou, se não houver, a da migration |
| `LiberacaoDaFatia.LiberadaDepois` | bool, padrão `false`; `true` quando a Fatia foi liberada pelo menu (sem smoke nem ZAP); volta a `false` nunca; quem lê o estado da Entrega ignora estas linhas |
| `LiberacaoDaFatia.ExcluidaEm`, `ExcluidaPorSub`, `ExcluidaPorNome`, `MotivoExclusao` | preenchidos juntos e uma vez, ao excluir; `MotivoExclusao` de 10 a 2000 caracteres |
| `Auditoria` (X1) | usa a categoria `Liberacao` (E7); nenhuma categoria nova |

Nenhuma tabela nova.

## Backend
`Esteira.Domain/Entregas` (`LiberacaoDaFatiaEntity`: `LiberarDepois`, `Excluir`, `PodeExcluir`), `Esteira.Application/Entregas/Liberacao` (`IControleDeFlags.LiberarDepoisAsync`, `ExcluirAsync`; handlers `LiberarDepoisCommand` e `ExcluirFatiaCommand`), `Esteira.Application/Fatias` (sobreposição no Painel e a aba), `Esteira.Data` (migration, repositório), `Esteira.Api/Controllers` (`FlagsController` ou novo `AguardandoLiberacaoController`).

**`IControleDeFlags`** (dentro da transação de quem chama, nunca do controller):
- `LiberarDepoisAsync(codigoFatia, contexto)`: confere a Fatia `aguardando`, com flag e não `excluida`; regra de quem abriu a Entrega de origem (como `DecidirLiberacaoAsync`); a trava de dependência por Projeto (mesma validação, mesmo erro `flag.dependencia-nao-liberada`); nenhum flag da Fatia em `aplicando` (`flag.em-aplicacao`). Grava `FlagDoAmbiente.Ligado=true` e `aplicando` em cada Projeto da Fatia que não é o da própria Esteira, a `LiberacaoDaFatia` em `liberando` com `LiberadaDepois=true` e `DecididaEm/Por/Nome`, as Ações `AplicarFlags` por Projeto (o dependente só depois do Projeto de que depende; mesmo `PedirAcoesAsync` da E7) e a auditoria. Fatia que só passa pelo Projeto da própria Esteira (`ESTEIRA_FALLBACK`) fica `liberada` na chamada, sem Ação (como na E7).
- `ExcluirAsync(codigoFatia, motivo, contexto)`: confere `aguardando` com flag; motivo de 10 a 2000; grava o estado `excluida`, o motivo e o nome. **Não** mexe em `FlagDoAmbiente` (o flag já está desligado).
- `AoFimDaPipelineAsync` (E7.3/E7.4) passa a tratar a Ação `AplicarFlags` de uma Fatia `liberando`: `success` → `FlagDoAmbiente.Estado=aplicado`, Fatia `liberada` quando todos os Projetos aplicaram, e uma `LerFlags`; `failed`/`canceled` → `falhou`, Fatia `falha-ao-liberar`, Ações dependentes canceladas. Nada é restaurado sozinho. Idempotente.
- `ReexecutarLiberacaoAsync` e `ReaplicarAsync` (E7), quando a Fatia é `LiberadaDepois=true` e está em `falha-ao-liberar`, gravam a Ação **`AplicarFlags`** (tentativa +1), nunca `Liberar`: a Fatia não tem Fluxo de liberação a refazer e o processo `liberacao` rodaria smoke e ZAP.
- `EstadoDaEntrega`/`ObterEntregaQuery`: `Selecionadas` passa a filtrar `LiberadaDepois=false`.

**Rotas (front, sessão, `Features:E4`, `Features:E7` e `Features:E7b`; desligada qualquer uma, 404).** Autorização parte da Aplicação da rota; inexistente e sem papel respondem o mesmo `404`; papel sem a ação, `403`.
- `POST /api/v1/aplicacoes/{aplicacaoId}/fatias/{codigoFatia}/liberar` `{motivoAutoaprovacao?}`: `202` com `{codigoFatia, estado}`. `OperacaoAplicacao.LiberarFatia` (Aprovador de negócio ou MOR).
- `POST /api/v1/aplicacoes/{aplicacaoId}/fatias/{codigoFatia}/excluir` `{motivo}`: `200` com `{codigoFatia, estado}`. Nova `OperacaoAplicacao.ExcluirFatia` (Aprovador de negócio ou MOR).
- `GET /api/v1/fatias`: ganha `aba=aguardando` (Fatias `aguardando`, com flag) e `aba=liberadas` (`liberando`, `liberada`, `falha-ao-liberar`); `aba=todas` inclui `excluida`. Cada linha ganha, nos estados novos, `liberacao` (`estado`, `idadeDias`, `liberadaDepois`, `decididaPor`, `excluidaPor`, `motivoExclusao`, `entregaId`) e `permissoes` (`podeLiberar`, `podeExcluir`). `aba=prontas` deixa de trazer Fatia que tem `LiberacaoDaFatia`.
- A leitura da Entrega (E7) não muda de forma; a Fatia `liberada` depois aparece nela com `liberadaDepois=true`.

**Estados do Painel** (`EstadoDaFatia`): ganha `AguardandoLiberacao`, `Liberada` e `Excluida`. A derivação do GitLab (P1) fica como está; a sobreposição do banco acontece em `ListarFatiasHandler` (uma consulta por Aplicação, por `CodigoFatia`), nunca dentro do instantâneo guardado no Redis. **Aplicação sem linha de `LiberacaoDaFatia` para a Fatia** mantém o estado lido.

**Permissões e erros (ADR-0003).** Sem papel: `403 liberacao.sem-permissao`; Fatia fora de `aguardando`: `409 liberacao.fatia-nao-aguarda`; `422 liberacao.fatia-invalida` se a Fatia não tem flag; motivo ausente ou fora de 10–2000: `400 exclusao.motivo-invalido`; `409 flag.dependencia-nao-liberada`, `409 flag.em-aplicacao`, `403 aprovacao.quem-abriu-nao-decide` e `400 liberacao.motivo-invalido` reaproveitados da E7.

**Auditoria (X1)**, categoria `Liberacao`, na mesma transação: liberou depois (com Entrega de origem, autoaprovação e motivo) e excluiu (com motivo). Depois do commit, evento `EntregaAtualizada` (T1) para a Entrega de origem e `FatiasAtualizadas` (se existir) para o Painel; falha do tempo real nunca desfaz a ação.

**Concorrência.** Caminhos de escrita: Liberar depois; Excluir; Desligar (E7) sobre a mesma Fatia; Reaplicar/Reexecutar (E7); webhook da pipeline; Rollback (E6) devolvendo a Fatia a `aguardando`; decisão da E7 sobre a Entrega de origem. Índice único `AplicacaoId+CodigoFatia` e o token (`xmin`) de `FlagDoAmbiente` já existentes; a `LiberacaoDaFatia` ganha token de concorrência (`xmin`) se ainda não tem. Duas chamadas simultâneas sobre a mesma Fatia (Liberar × Liberar, Liberar × Excluir, Excluir × Excluir, Liberar × Desligar) aceitam uma e recusam a outra com `409 liberacao.conflito` (ou `flag.em-aplicacao`), nunca `500`.

## Frontend
Feature `features/fatias/` (api service · domain service · pages · components; spartan/ui; texto pt-BR; tipos gerados do OpenAPI com `generate:api-types` depois da API; flag `E7b` em `features.json`). Segue `prototipo-painel-fatias.html` e `prototipo-aguardando.html`.

- **Abas novas** no Painel: **Aguardando liberação** e **Liberadas**, entre "Prontas para Entrega" e "Todas", visíveis só com `Features:E7b`. Contagem na aba "Aguardando liberação".
- **Linha da aba "Aguardando liberação":** `<código> — <título>`, Projeto, badge âmbar "Aguardando liberação", idade "há N dias" e os botões **Liberar** e **Excluir** (só com `permissoes.podeLiberar`/`podeExcluir`; sem permissão a linha é só leitura, sem botão desativado enganoso).
- **Gaveta Liberar** (reaproveita o padrão da gaveta da E7c): texto "Liberar depois **não roda smoke nem ZAP**. É por sua conta e risco e fica registrado com o seu nome." Fatia `api + frontend` mostra "liga a API e depois o front". Campo de motivo da autoaprovação só para MOR que abriu a Entrega. Botão **Liberar** e **Cancelar**; foco no título ao abrir, `Esc` fecha, erro da API legível dentro da gaveta; ação aceita não vira falha quando só a recarga falha (padrão da E7c).
- **Gaveta Excluir:** motivo obrigatório (10 a 2000, contador), texto "A Fatia fica Excluída; o flag segue desligado e a limpeza do código vira uma Fatia (E8b)". Botão destrutivo **Excluir**.
- **Estados depois da ação:** a linha passa a "Liberando…" (badge azul, `aria-live="polite"` só na troca de estado), depois sai da aba e aparece em "Liberadas"; `falha-ao-liberar` mostra "Falha ao liberar" com **Reexecutar** e **Reaplicar** (as rotas da E7 por Aplicação) e **Desligar**. O tempo real da T1 atualiza sem recarregar.
- **Aba "Liberadas":** só leitura, com o estado (Liberando, Liberada, Falha ao liberar) e "liberada depois, sem smoke nem ZAP" quando `liberadaDepois`.
- **Preview:** cenários novos na sessão e nos dados falsos tipados pelo contrato: Aprovador de negócio com 3 Fatias aguardando (uma `api + frontend`, uma com mais de 30 dias), sem permissão (sem botões), Liberando, Liberada depois, `falha-ao-liberar` e Excluída em "Todas".
- Texto vindo do GitLab (título) e o motivo da exclusão como texto interpolado, nunca `innerHTML`.

## Infra
N/A. Chave nova: `Features:E7b` (ausente = desligado) no Ambiente e `E7b` em `features.json` do front, nasce desligada em produção.

## Critérios (EARS)
1. Quando a aba "Aguardando liberação" é pedida, a Esteira deve devolver as Fatias com `LiberacaoDaFatia` `aguardando` e com flag, com `idadeDias` desde a publicação, e a aba "Prontas para Entrega" não deve mais trazê-las.
2. Quando uma Fatia tem `LiberacaoDaFatia` `liberando`, `liberada` ou `falha-ao-liberar`, a Esteira deve mostrá-la como **Liberada** (aba "Liberadas") e `excluida` como **Excluída** (só em "Todas"); sem linha na `LiberacaoDaFatia`, deve manter o estado lido do GitLab.
3. Quando o Aprovador de negócio (ou o MOR) chama Liberar numa Fatia `aguardando` com flag, a Esteira deve, na mesma transação, gravar `FlagDoAmbiente` ligado e `aplicando` em cada Projeto da Fatia, marcar a Fatia `liberando` com `LiberadaDepois=true` e o nome de quem decidiu, e gravar uma Ação `AplicarFlags` por Projeto, com a do Projeto dependente esperando a do Projeto de que depende; nenhuma Ação `Liberar` nem pipeline `liberacao`.
4. Quando a pipeline `flag` da Ação termina `success`, a Esteira deve marcar o flag `aplicado` e a Fatia `liberada` quando todos os Projetos aplicaram; `failed` ou `canceled`, a Fatia `falha-ao-liberar` e o flag `falhou`, mantendo `Ligado=true`, sem restaurar nada sozinha; reentrega do webhook não duplica.
5. Quando Liberar depois conclui ou falha, a Esteira não deve alterar o estado da Entrega de origem (segue `concluida`): o estado da Entrega só considera as Fatias da decisão original.
6. Se a Fatia não está `aguardando`, a Esteira deve recusar Liberar com `409 liberacao.fatia-nao-aguarda`; se não tem flag, `422 liberacao.fatia-invalida`; sem nada gravado.
7. Se o flag da Fatia em um Projeto dependeria da mesma Fatia liberada em outro Projeto de que ele depende e ela não está, a Esteira deve recusar com `409 flag.dependencia-nao-liberada`, dizendo qual Fatia e em qual Projeto liberar; o Atalho não muda isso.
8. Se quem abriu a Entrega de origem chama Liberar, a Esteira deve recusar com `403 aprovacao.quem-abriu-nao-decide`; o MOR deve ser aceito marcando autoaprovação e exigindo `motivoAutoaprovacao` de 10 a 2000 caracteres (`400 liberacao.motivo-invalido`).
9. Se um flag da Fatia está `aplicando`, a Esteira deve recusar Liberar, Excluir e os outros comandos sobre ele com `409 flag.em-aplicacao`.
10. Quando o Aprovador de negócio (ou o MOR) chama Excluir com `motivo` numa Fatia `aguardando` com flag, a Esteira deve marcar a Fatia `excluida`, registrar motivo, nome e data, não mexer em `FlagDoAmbiente` e auditar; a Fatia nunca mais volta ao menu nem à seleção de Entrega nova.
11. Se o motivo do Excluir está ausente ou fora de 10 a 2000 caracteres, a Esteira deve recusar com `400 exclusao.motivo-invalido`; se a Fatia não está `aguardando` (inclusive `liberada`, que precisa ser desligada antes), `409 liberacao.fatia-nao-aguarda`; sem flag, `422 liberacao.fatia-invalida` (Excluir sem flag é da E8).
12. Quando Reexecutar ou Reaplicar é pedido numa Fatia `falha-ao-liberar` com `LiberadaDepois=true`, a Esteira deve gravar uma Ação `AplicarFlags` (tentativa +1) e nunca uma `Liberar`.
13. Quando o Desligar da E7 devolve uma Fatia liberada depois a `aguardando`, a Esteira deve mostrá-la de novo na aba "Aguardando liberação"; o Rollback (E6) que a devolve a `aguardando` também.
14. Enquanto a pessoa não tem o papel (Aprovador de negócio ou MOR), a Esteira deve devolver as Fatias da aba sem `podeLiberar`/`podeExcluir` e recusar as rotas com `403`; Aplicação inexistente ou sem papel de leitura, `404` igual.
15. Se duas requisições simultâneas competem sobre a mesma Fatia (Liberar × Liberar, Liberar × Excluir, Excluir × Excluir, Liberar × Desligar; webhook × comando), a Esteira deve aceitar uma e recusar a outra (`409`), nunca `500` e nunca dois estados para o mesmo flag.
16. Quando a tela recebe a aba, a Esteira deve exibir a linha com idade, e o front deve abrir a gaveta Liberar com o aviso "não roda smoke nem ZAP", exigir o motivo da autoaprovação só do MOR que abriu a Entrega, enviar a ação uma vez por clique e mostrar o erro da API dentro da gaveta; a gaveta Excluir deve exigir o motivo antes de habilitar o botão.
17. Quando a ação é aceita pela API e só a recarga da lista falha, o front não deve tratar como falha da ação.
18. Enquanto `Features:E7b` está desligada (ou `E7`/`P1`), a Esteira deve se comportar como na E7/E7c: sem as abas novas, sem `liberacao` nas linhas, rotas novas respondendo `404`, e o front sem as abas nem os botões.
19. Se a Fatia passa só pelo Projeto da própria Esteira (`ESTEIRA_FALLBACK=true`), a Esteira não deve gravar Ação de flag para ele: a Fatia fica `liberada` na chamada.

## Testes
Marca `E7b` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio (xUnit):** `LiberacaoDaFatiaEntity.LiberarDepois`/`Excluir` e as transições (3, 4, 6, 10, 11), `EstadoDaEntrega` ignorando `LiberadaDepois` (5), migration expand-only (`excluida`, colunas novas).
- **Aplicação:** `IControleDeFlags` com repositórios e GitLab falsos (3, 4, 6–12, 19); sobreposição do estado do banco ao instantâneo do Painel e as abas (1, 2, 13, 14, 18).
- **Integração (PostgreSQL real, RabbitMQ real):** corridas com barreira nos pares do critério 15; webhook da pipeline `flag` atualizando flag e Fatia (4); idempotência da reentrega; `GET /fatias` contra o banco (1, 2).
- **API (HTTP):** `404`/`403`/`409`/`422`/`400` das rotas novas e o contrato OpenAPI (6–11, 14, 18).
- **Front (Vitest + testing-library):** abas e linhas por estado, gavetas Liberar e Excluir (foco, `Esc`, erro, motivo, um envio por clique), recarga que falha depois da ação aceita (16, 17), sem permissão (14), flag desligada (18).
- **E2E + axe:** o cenário de preview "Aprovador de negócio" abre a aba, libera uma Fatia e exclui outra (`axe` sem violações nas gavetas).

## Atualização de 2026-12-30 (ADR-0029)

A Fatia `liberada-em-parte` aparece aqui com os Projetos que faltam. Liberar liga só eles, sem smoke nem ZAP. Excluir não é oferecido.
