# 08 — Endurecimento da sessão II (X5)

risco: alto   <!-- toca auth, sessão e o que fica exposto na rede -->
flag: não   <!-- endurecimento; nenhum comportamento novo para quem usa dentro dos limites -->
base: workspace@00ba8e9 · esteira-api@850b8b7 · esteira-frontend@c1e3cdc · 2026-12-26

## Contexto necessário

- `docs/adr/0004-autenticacao-bff.md`, `docs/adr/0003-erros.md`, `docs/adr/0010-acoes-do-bot.md`.
- `specs/feature/base/04-sessao-bff.md` e `specs/feature/base/06-endurecimento-da-sessao.md`.
- `esteira-api/docs/PENDENCIAS.md` ("Segurança e acesso" e "Da P2b").

## Ideia

Fecha o que sobrou da revisão de segurança da B3 antes do primeiro deploy real: limite de requisições no login, cache no `/health`, `/health` e `/metrics` só de redes conhecidas, cookies com prefixo, HSTS, conferência do `id_token` e menções que ainda notificam no comentário do bot.

Decisões (aprovadas pelo humano em 2026-12-26):

- 30 requisições por minuto por IP em `/api/v1/auth/*`; `/health` com cache de 10 s.
- `/health` e `/metrics` respondem só a redes configuradas; o padrão são o loopback e as redes privadas.
- O cookie do login tem `Path=/api/v1/auth`, que o `__Host-` não permite: ele usa `__Secure-`.
- Só recursos do próprio ASP.NET Core (`RateLimiting`, `Hsts`): nenhuma dependência nova.

**Fora:** TLS no Redis e no Keycloak (issue na `ai-infra`; o código já aceita `ssl=true` e `https`), `dotnet list package --vulnerable` no CI (issue no `template-ci`), janela de graça do refresh concorrente.

## Dados

N/A.

## Backend

- **Limite:** `AddRateLimiter` com janela fixa de 1 min particionada pelo IP do cliente, só nas rotas de `AuthController`. Recusa `429` em Problem Details (ADR-0003), código `auth.limite-excedido`, com `Retry-After`. Chave `Seguranca:LimiteDeAuthPorMinuto` (padrão 30).
- **IP do cliente:** o `UseForwardedHeaders` já existente vem antes do limite e da restrição de rede.
- **Cookies:** com `Autenticacao:RequerHttps`, a sessão é `__Host-esteira_session` e o login `__Secure-esteira_login`; sem, os nomes atuais. Leitura, escrita e limpeza usam o mesmo nome (`CookieSessao`).
- **HSTS:** `UseHsts` fora de Development.
- **id_token:** no callback, além do `nonce`, o `iss` deve ser o emissor do discovery e o `aud` deve conter `Keycloak:ClientId`.
- **Health:** o resultado das verificações vale por 10 s (`Seguranca:CacheDoHealthSegundos`), com uma só execução por vez.
- **Rede:** `/health` e `/metrics` respondem `404` fora de `Seguranca:RedesPermitidas` (lista CIDR; padrão `127.0.0.0/8`, `::1/128`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`). Requisição sem IP remoto (servidor em memória) conta como local.
- **Citação:** `CitacaoDoHumano` põe um espaço de largura zero (U+200B) depois de `@`, `#` e `!` no nome e no texto do humano.
- **Concorrência:** nenhuma escrita nova; o cache do health é o critério 7.

## Frontend

N/A.

## Infra

Registrar em `docs/mudancas-infra.md` o TLS do Redis e do Keycloak nos ambientes publicados e as chaves `Seguranca:*`.

## Critérios (EARS)

1. Quando um IP passa de 30 requisições em um minuto em `/api/v1/auth/*`, a API deve responder `429` com `auth.limite-excedido` e `Retry-After`.
2. O limite deve ser por IP do cliente (o do `X-Forwarded-For` atrás do proxy, fora de Development) e não deve atingir outras rotas nem outros IPs.
3. Enquanto `Autenticacao:RequerHttps` for verdadeiro, a API deve usar `__Host-esteira_session` e `__Secure-esteira_login` no login, na leitura e no logout; sem ele, os nomes atuais.
4. Enquanto não for Development, a API deve enviar `Strict-Transport-Security` nas respostas HTTPS.
5. Se o `id_token` do callback tiver `iss` diferente do emissor ou `aud` sem o `ClientId`, a API deve recusar o login sem criar sessão.
6. Quando o `/health` é chamado de novo dentro de 10 s, a API deve devolver o mesmo resultado sem consultar as dependências.
7. Se várias chamadas ao `/health` chegarem juntas com o cache vencido, a API deve executar as verificações uma vez só.
8. Se `/health` ou `/metrics` for chamado de um IP fora das redes permitidas, a API deve responder `404`.
9. Quando o bot posta um texto escrito por uma pessoa, `@usuario`, `#1` e `!1` não devem virar menção nem referência.

## Testes

Todos com `[Trait("Fatia", "X5")]`.

- **API (integração/HTTP):** 1, 2, 3, 4, 5, 6, 8.
- **Unitário:** 7 (barreira com verificação falsa), 9.
