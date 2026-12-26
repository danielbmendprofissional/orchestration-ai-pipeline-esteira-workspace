# 09 — Corrida de liberação e testes intermitentes (X8)

risco: alto   <!-- mexe em quem ocupa hml e produção -->
flag: não   <!-- correção; a orquestração continua atrás de `Features:E4` -->
base: workspace@00ba8e9 · esteira-api@850b8b7 · esteira-frontend@c1e3cdc · 2026-12-26

## Contexto necessário

- `CONTEXT-MAP.md` (Fluxo, Ambiente, Em fila / Superado).
- `docs/adr/0009-agregados-e-ocupacao-do-ambiente.md`, `docs/adr/0023-etapas-do-fluxo.md`.
- `specs/feature/entrega/06-orquestracao-do-fluxo.md`.
- `esteira-api/docs/PENDENCIAS.md` ("Da X6" e "Da E1c").

## Ideia

A X6 protegeu a reconciliação: ela só solta a produção se o ocupante ainda for o Fluxo que conferiu. Os outros chamadores de `AoLiberarAsync` conferem o ocupante e o `AoLiberarAsync` relê; uma liberação concorrente entre as duas leituras solta o Fluxo recém-promovido. Esta fatia fecha esses caminhos e estabiliza os testes de integração intermitentes.

Aprovada pelo humano em 2026-12-26 (fatia X8 criada por ele nesta data).

**Fora:** mudar o token de concorrência da ocupação; a tela.

## Dados

N/A.

## Backend

- `OrquestradorDoFluxo.AoSairDoHmlAsync`, `AoSuperarAsync` e `AoCancelarAsync`: passam `ContextoDaOrquestracao.SomenteDoFluxo` com o Fluxo conferido; `ambiente.ocupado` nesse caminho significa que não há o que soltar, e a operação segue com sucesso.
- `TratadorDeWebhookGitLab` (produção concluída): passa o mesmo `SomenteDoFluxo`; a recusa mantém o caminho atual (grava só o status da Etapa).
- Intermitentes: `LeitorDeDivergenciaDeFlagE7Tests.AbreResolveEFicaIncompleta`, `LiberacaoPipelineHttpE7Tests.FalhaReexecutaELibera`, `PrazoLimpezaHttpE8bTests.Corrida_DoisPut`, `WebhookRegistroHttpTests.Partida`, `AguardandoHttpE3bTests.LiberarFatiasParaAprovadorDeNegocio`. Achar a causa, sem `Skip` nem repetição automática do teste.
- **Concorrência:** caminhos de escrita cobertos pelo critério 1: sair do hml (decisão e Atalho), superar, cancelar e webhook da produção.

## Frontend

N/A.

## Infra

N/A.

## Critérios (EARS)

1. Se o ocupante do Ambiente muda entre a conferência e a liberação (sair do hml, superar, cancelar ou produção concluída), a Esteira não deve soltar o Fluxo que passou a ocupar.
2. Quando isso acontece no sair do hml, no superar ou no cancelar, a operação pedida deve terminar com sucesso.
3. Quando isso acontece no webhook da produção concluída, a Esteira deve gravar o status da Etapa e não pedir o rótulo por essa via.
4. Quando a suíte completa da API roda três vezes seguidas, ela deve passar nas três; se a causa de um intermitente não se reproduzir, a entrega registra o que foi tentado e mantém a pendência.

## Testes

Todos com `[Trait("Fatia", "X8")]`.

- **Unitário (Application):** 1, 2, 3, com repositório de ocupação que troca o ocupante entre as duas leituras.
- **Suíte:** 4, rodada três vezes.
