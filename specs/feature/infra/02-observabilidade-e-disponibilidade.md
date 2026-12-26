# 02 — Observabilidade e disponibilidade (O1)

risco: baixo   <!-- sem auth, permissão, migração ou dependência nova -->
flag: não   <!-- infra -->
base: workspace@00ba8e9 · esteira-api@850b8b7 · esteira-frontend@c1e3cdc · 2026-12-26

## Contexto necessário

- `docs/agents/observabilidade-backup.md`.
- `specs/feature/base/08-endurecimento-da-sessao-ii.md` (cache e rede do `/health`).
- `docs/adr/0010-acoes-do-bot.md`.

## Ideia

A Esteira é fail-closed: fora do ar, nada publica. Quem opera precisa saber se o processo está vivo, se está pronto, se há trabalho parado e o que fazer.

Decisões (aprovadas pelo humano em 2026-12-26): escopo completo — health vivo e pronto, métricas de Ações do bot e outbox, runbook e pedido de alerta por e-mail na `ai-infra` (ai-infra#2).

**Fora:** as regras de alerta do Prometheus (ai-infra#2); painel no Grafana.

## Dados

N/A (só leitura de `AcaoBot` e das tabelas do outbox).

## Backend

- `/health/live`: responde sem consultar dependência. `/health/ready`: Postgres, Redis, RabbitMQ e Keycloak. `/health` continua como está (mesmo conjunto do `ready`). Os três com a restrição de rede da X5; `ready` com o cache da X5.
- Coleta em segundo plano a cada `Observabilidade:IntervaloDaColetaSegundos` (padrão 30), publicada no `/metrics`:
  `esteira_acoes_bot_pendentes` (pedidas + executando), `esteira_acao_bot_pendente_mais_antiga_segundos`,
  `esteira_outbox_pendente`, `esteira_outbox_mais_antiga_segundos`, `esteira_coleta_falhas_total`.
  Sem nada pendente, as idades são 0.
- **Concorrência:** N/A (só leitura).

## Frontend

N/A.

## Infra

Runbook em `esteira-api/docs/runbook.md`: o que cada health e métrica diz, o que fazer com a API fora do ar, dependência caída, Ação do bot parada e outbox parado, e como publicar a própria Esteira com ela fora (ADR-0025).

## Critérios (EARS)

1. Quando `/health/live` é chamado, a API deve responder `200` sem consultar Postgres, Redis, RabbitMQ ou Keycloak.
2. Se uma dessas dependências está fora, `/health/ready` deve responder `503`.
3. `/health/live` e `/health/ready` devem responder `404` fora das redes permitidas.
4. A API deve publicar no `/metrics` a quantidade de Ações do bot pendentes e a idade da mais antiga.
5. A API deve publicar no `/metrics` a quantidade de mensagens no outbox e a idade da mais antiga.
6. Se a coleta falha, a API deve continuar no ar, registrar `Warning` e somar em `esteira_coleta_falhas_total`.
7. O repositório deve ter o runbook com os cenários da seção Infra.

## Testes

Todos com `[Trait("Fatia", "O1")]`.

- **API (integração/HTTP):** 1, 2, 3, 4, 5.
- **Unitário:** 6.
- **Revisão:** 7.
