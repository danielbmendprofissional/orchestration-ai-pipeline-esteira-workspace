# 03 — Endurecimento do cadastro

risco: alto   <!-- toca segredo (detecção em Destino) e altera colunas existentes (migração de banco) -->
flag: sim   <!-- Features:A1b — gateia só a rota de consulta do grupo e o filtro do menu por papel; tamanho máximo e detecção de segredo valem sempre (endurecimento de segurança não se desliga) -->
preview: features/aplicacoes — rota `/aplicacoes` (menu e gaveta "Nova aplicação")
base: workspace@98e34bd · esteira-api@0eb492f · esteira-frontend@82f2335 · 2026-11-29

## Contexto necessário
- CONTEXT-MAP.md (Aplicação, Destino, Papéis)
- docs/adr/0003-erros.md, 0016-schema-esteira.md, 0019-feature-flags-e-liberacao.md, 0026-flags-da-esteira-ligados-por-padrao.md
- docs/agents/padrao-api.md (erros, permissões, flags) e padrao-frontend.md (camadas, flags, preview)
- specs/feature/aplicacoes/01-cadastro-aplicacao.md (critérios 3, 4, 10, 12, 17) · 02-teto-de-custo-dos-agentes.md (desenho de flag adicional ao `A1`)
- esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md (seção "Da A1")

## Ideia
Fecha quatro pendências que a revisão da A1 deixou no cadastro, sem criar tela nova:

1. **Segredo em Destino.** Hoje só a chave com nome de segredo é recusada. Passa a recusar também chave com mais nomes de segredo (`PWD`, `PASSWD`, `AUTH`, `BEARER`, `PRIVATE`, `COOKIE`, `CERT`) e **valor** com cara de segredo (URL com usuário e senha, JWT, `glpat-`, `ghp_`/`gho_`/`ghs_`, `AKIA…`, `xoxb-`/`xoxp-`, bloco `-----BEGIN … PRIVATE KEY-----`). O Destino é lido por todo papel e vai inteiro para a auditoria, então o que entra ali nunca pode ser segredo.
2. **Tamanho máximo de entrada.** Nome, sigla, usuário do papel, nome do Destino e a configuração do Destino ganham limite (e `HasMaxLength` nas colunas); as rotas de escrita do cadastro recusam corpo grande com 413.
3. **Menu "Aplicações" por papel.** O item (e a rota) só aparece para quem é MOR ou tem papel em alguma Aplicação.
4. **Validação do grupo.** A gaveta "Nova aplicação" mostra o grupo encontrado (ou o erro) ao sair do campo, por uma rota nova de consulta que não cria nada.

Fica de **fora**: o prazo da limpeza configurável por Aplicação (a decisão é da **E8b**, que ainda não rodou; se ela decidir que entra, vira coluna e campo lá); reavaliar Destinos já gravados (os que existem não são tocados; ao editar, a regra nova vale); as demais pendências da A1 (flags ligados por padrão, smoke contra o GitLab real, piso fixo duplicado na tabela de política), que não são desta fatia.

Limites escolhidos (a spec fixa; mudar é editar a constante): `Nome` da Aplicação 120 · `Sigla` 20 · grupo do GitLab (caminho) 255 · `Usuario` do papel 100 · `Nome` do Destino 100 · configuração do Destino: até 30 chaves, chave até 64 caracteres, valor até 512, `Ordem` de 0 a 1000 · corpo das rotas de escrita do cadastro 64 KB.

## Dados
**Migration** no schema `esteira` (ADR-0016), só `AlterColumn` de tamanho (`text` → `varchar(N)`), sem perder dado:

| Tabela.coluna | Novo tipo |
|---|---|
| `Aplicacao.Nome` | `varchar(120)` |
| `Aplicacao.Sigla` | `varchar(20)` |
| `Aplicacao.GrupoGitLabCaminho` | `varchar(255)` |
| `PapelAplicacao.Usuario` | `varchar(100)` |
| `Destino.Nome` | `varchar(100)` |

A migration **não trunca nada**: se existir linha acima do limite ela falha inteira (fail-closed), e a correção é editar o dado antes. A configuração do Destino (`jsonb`) fica sem mudança de coluna: o limite é validado no domínio. Constantes de limite ficam nas entidades (`AplicacaoEntity.MaxNome`, `DestinoEntity.MaxChavesConfiguracao`, …) e as configurations do EF usam as mesmas.

## Backend
Em `Esteira.Domain/Aplicacoes`, `Esteira.Application/Aplicacoes`, `Esteira.Data/Aplicacoes/Write/CadastroConfigurations.cs` e `Esteira.Api`.

- **`DestinoEntity.Validar`** (`DestinoEntity.cs`): amplia `IndiciosDeSegredo` com `PWD`, `PASSWD`, `AUTH`, `BEARER`, `PRIVATE`, `COOKIE`, `CERT` e passa a olhar o **valor** (regex compilada com tempo limite): `://usuario:senha@`, JWT (`eyJ…\..+\..+`), `glpat-`, `ghp_`/`gho_`/`ghs_`, `AKIA` + 16 caracteres, `xox[bp]-`, `-----BEGIN … PRIVATE KEY-----`. Mesmo código `destino.configuracao-com-segredo`; a mensagem cita só a **chave**, nunca o valor. Também valida tamanhos (`destino.configuracao-grande`, `destino.nome-grande`).
- **Tamanhos**: `AplicacaoEntity.Validar` (`aplicacao.nome-grande`, `aplicacao.sigla-grande`), grupo no `CriarAplicacaoValidator` (`aplicacao.grupo-grande`), `PapelAplicacaoEntity`/`PapelCommands` (`papel.usuario-grande`). Todos 422 (`Validation`), nunca 500.
- **Corpo grande**: as rotas de escrita de `AplicacoesController` e dos controllers de Projeto/Destino/Papel recusam corpo acima de 64 KB com 413 (mesmo padrão do `WebhookGitLabController`: `IHttpMaxRequestBodySizeFeature` + checagem de `ContentLength`), via atributo/filtro reaproveitável, não repetido por rota.
- **Consulta do grupo**: `GET /api/v1/aplicacoes/gitlab/grupo?caminho=<grupo>` (query string, porque o caminho de subgrupo tem `/`). Só quem pode criar Aplicação (MOR; os outros 403 `acesso.papel-insuficiente`). Atrás de `[FeatureFlag("A1b")]` além do `A1`. Devolve `{ caminho, nome, jaVinculado }` usando `IGitLab.ObterGrupoAsync` e `IAplicacaoRepositorio.GrupoVinculadoAsync`; erros reaproveitam `gitlab.grupo-nao-encontrado`, `gitlab.bot-nao-configurado`, `gitlab.indisponivel`. Não grava nada nem audita. O grupo `jaVinculado` é sucesso com a marca (o front mostra o aviso); quem recusa continua sendo a criação (`aplicacao.grupo-ja-vinculado`).
- **Menu por papel**: `GET /api/v1/aplicacoes/permissoes` (hoje `{ podeCriar }`) ganha `podeVer` = MOR **ou** pelo menos um `PapelAplicacao` da pessoa (em `IAutorizacaoAplicacao`, nova consulta `TemAlgumPapelAsync`; hoje `Globais()` é síncrono, passa a assíncrono). Não depende do flag `A1b`: é campo aditivo; o flag só decide se o front o usa.
- **Auditoria**: nada novo grava; o antes/depois dos Destinos continua igual (e agora sem segredo possível).
- **Concorrência:** N/A (nenhum caminho de escrita novo; a consulta do grupo só lê).

## Frontend
Feature `features/aplicacoes/` e `layout/`. `isEnabled('A1b')` (ausente = desligado; `public/features.json` em dev com `"A1b": true`, ADR-0026).

- **Menu e rota por papel**: o item "Aplicações" e a rota `/aplicacoes` só valem quando `isEnabled('A1b')` **e** `podeVer` (lido de `/aplicacoes/permissoes` uma vez, depois do login, junto do `me`). Com o flag desligado, o comportamento da A1 não muda (qualquer logado vê). Sem `podeVer`, a rota direta cai em `/sem-acesso`. O filtro mora em `layout/menu.ts` (`itensDeMenu` ganha o terceiro predicado) e no guard, sem regra de papel no front: só lê o booleano da API.
- **Validação do grupo** (`aplicacao-gaveta.component.ts`): ao sair do campo "Grupo do GitLab" (e só no modo `nova`), chama a rota de consulta e mostra "Grupo encontrado: <nome> (<caminho>)", ou o erro da API no campo, ou o aviso "já vinculado a outra Aplicação". Campo vazio não consulta; consulta em andamento mostra estado de carregando; indisponibilidade do GitLab vira aviso, não bloqueia o botão Salvar (quem decide é a criação). Flag `A1b` desligado → sem consulta (comportamento da A1).
- **Tamanho no front**: `maxlength` nos campos (nome, sigla, grupo, usuário, nome do Destino) e o editor de chave→valor mostra o erro da API (`destino.configuracao-com-segredo`, `destino.configuracao-grande`) junto da chave; sem regra de segredo duplicada no front.
- **Camadas:** `aplicacoes-api.service.ts` (+ versão `preview`), `aplicacoes.service.ts` (`consultarGrupo`, `podeVerAplicacoes`), tipos gerados do OpenAPI (`generate:api-types` depois da API).
- **Preview:** sessão falsa com `podeVer: true` e consulta de grupo falsa (um encontrado, um já vinculado, um inexistente), tipadas pelos tipos gerados.

## Infra
N/A (nenhuma chave de contrato; flag `Features__A1b` no Ambiente, ligado por padrão na Esteira — ADR-0026).

## Critérios (EARS)
1. Se a configuração de um Destino tem chave que contém `PWD`, `PASSWD`, `AUTH`, `BEARER`, `PRIVATE`, `COOKIE` ou `CERT` (sem diferenciar maiúsculas), a Esteira deve recusar (`destino.configuracao-com-segredo`) citando só o nome da chave.
2. Se a configuração de um Destino tem **valor** com cara de segredo (URL com `usuario:senha@`, JWT, `glpat-`, `ghp_`/`gho_`/`ghs_`, `AKIA` + 16 caracteres, `xoxb-`/`xoxp-`, ou bloco `BEGIN … PRIVATE KEY`), a Esteira deve recusar (`destino.configuracao-com-segredo`) citando só a chave, nunca o valor, e não gravar nem auditar o Destino.
3. Quando a configuração de um Destino não tem chave nem valor com cara de segredo (ex.: `KUBE_CONTEXT=hml`, `URL=https://app.exemplo.com/api`), a Esteira deve aceitá-la como hoje.
4. Se o nome ou a sigla da Aplicação, o caminho do grupo, o usuário do papel ou o nome do Destino excedem 120, 20, 255, 100 e 100 caracteres, a Esteira deve recusar com 422 (`aplicacao.nome-grande`, `aplicacao.sigla-grande`, `aplicacao.grupo-grande`, `papel.usuario-grande`, `destino.nome-grande`) e não gravar nada.
5. Se a configuração de um Destino tem mais de 30 chaves, chave com mais de 64 caracteres ou valor com mais de 512, ou `ordem` fora de 0–1000, a Esteira deve recusar com 422 (`destino.configuracao-grande`) e não gravar nada.
6. Se o corpo de uma rota de escrita do cadastro (Aplicação, Projeto, Ambiente, Destino, dependência, papel, política) passa de 64 KB, a Esteira deve recusar com 413 antes de processar.
7. Enquanto a migration é aplicada sobre dados dentro dos limites, a Esteira deve manter todas as linhas com os mesmos valores e alterar só o tipo das cinco colunas; se uma linha excede o limite, a migration deve falhar sem truncar.
8. Quando um MOR consulta `GET /aplicacoes/gitlab/grupo?caminho=<grupo>` de um grupo que o bot enxerga, a Esteira deve devolver `{ caminho, nome, jaVinculado }` sem gravar nem auditar nada; `jaVinculado` é verdadeiro se o grupo já pertence a uma Aplicação.
9. Se o grupo não existe ou o bot não o enxerga, ou o GitLab está indisponível, a consulta deve recusar com o código existente (`gitlab.grupo-nao-encontrado`, `gitlab.bot-nao-configurado` ou `gitlab.indisponivel`); se quem chama não é MOR, 403 (`acesso.papel-insuficiente`).
10. Enquanto `Features:A1b` estiver ausente ou desligado, a Esteira não deve responder a consulta de grupo (404) e o front não deve consultar o grupo nem filtrar o menu por papel.
11. Quando o front pede `/aplicacoes/permissoes`, a Esteira deve devolver `podeVer` verdadeiro para MOR ou para quem tem papel em ao menos uma Aplicação, e falso para quem não tem nenhum.
12. Enquanto `A1b` está ligado e `podeVer` é falso, o front não deve mostrar o item "Aplicações" e deve levar a rota `/aplicacoes` (e `/aplicacoes/:id`) a `/sem-acesso`.
13. Quando a pessoa sai do campo "Grupo do GitLab" na gaveta "Nova aplicação" com valor preenchido, o front deve mostrar o grupo encontrado, o aviso de já vinculado ou o erro da API no campo; com GitLab indisponível, deve avisar sem bloquear Salvar.
14. Quando a API recusa um Destino por segredo ou tamanho, o front deve mostrar a mensagem da API junto do editor de chave→valor, sem repetir a regra no front.

## Testes
Todo teste leva a marca `A1b` (`docs/agents/orchestration.md`, "Marca da fatia nos testes").
- **Domain** (`Esteira.Domain.Tests`): `DestinoEntity` — cada índice novo de chave, cada padrão de valor (positivo e vizinho válido; chave por substring tem falso-positivo aceito, como já é com `KEY`: `AUTHOR` e `KEYCLOAK_REALM` são recusadas e o dev renomeia), limites exatos e +1 (1, 2, 3, 4, 5); `AplicacaoEntity`/`PapelAplicacaoEntity` nos limites (4).
- **Application** (`Esteira.Application.Tests`): `CriarDestino`/`AlterarDestino` recusando sem gravar nem auditar (1, 2, 5); consulta do grupo com `IGitLab` falso — encontrado, já vinculado, inexistente, indisponível, não-MOR (8, 9); `Globais` com `podeVer` para MOR, para quem tem papel e para quem não tem (11).
- **Integração** (`Esteira.Integration.Tests`, PostgreSQL real): migration sobre dados existentes mantém valores e tamanhos; falha sem truncar com linha acima do limite (7); `varchar(N)` nas cinco colunas; `jsonb` do Destino sem segredo gravado depois de recusa.
- **API/HTTP**: 413 em cada controller de escrita do cadastro e 200 abaixo do limite (6); flag desligado → 404 na consulta do grupo (10); 403 para não-MOR (9); OpenAPI com a rota e o `podeVer`.
- **Frontend** (Vitest + Testing Library, `describe('[A1b] …')`): `itensDeMenu` e guard com flag desligado, `podeVer` falso e verdadeiro (10, 12); gaveta consultando ao sair do campo, estados encontrado/já vinculado/erro/indisponível/carregando (13); editor de Destino mostrando erro da API (14).
- **E2E** (Playwright, API simulada, `@A1b`): sem papel não vê "Aplicações" e `/aplicacoes` cai em `/sem-acesso`; MOR digita grupo inexistente e vê o erro ao sair do campo; Destino com segredo é recusado com a mensagem; axe-core sem violação AA na gaveta "Nova aplicação" com os estados novos.
