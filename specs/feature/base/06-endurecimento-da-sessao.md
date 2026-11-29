# B4 — Endurecimento da sessão BFF

risco: alto   <!-- sessão, redirecionamento de login e revogação de sessões -->
base: workspace@bce88cf · esteira-api@8fe3cf1 · esteira-frontend@02bb308 · 2026-11-29
flag: não   <!-- correção/endurecimento da B3 e da F0.5: sem mudança de comportamento novo para quem usa a Esteira; os repositórios da Esteira ficam fora do esquema de Entrega (ADR-0025) -->
preview: Indisponibilidade do provedor de login (`/indisponivel`)

## Contexto necessário
- esteira-api/CLAUDE.md e esteira-frontend/CLAUDE.md (camadas, padrões, testes)
- esteira-api/docs/PENDENCIAS.md (itens "Endurecimento da sessão" (a) e "Status de erro do provedor fora do ar") · esteira-frontend/docs/PENDENCIAS.md (itens "API revalida o `returnUrl`" e "Boot com o Keycloak fora do ar")
- docs/adr/0003-erros.md (mapa `TipoErro` → status; esta fatia acrescenta o 503) · docs/adr/0004-autenticacao-bff.md (reuse detection; esta fatia muda o "revoga todas as sessões")
- specs/feature/base/04-sessao-bff.md (B3: fluxo de refresh, trava, `FluxoSessao`) e specs/feature/base/05-shell-e-sessao-no-front.md (F0.5: boot, `authGuard`, interceptor de sessão)
- docs/agents/padrao-api.md (seção Sessão) · docs/agents/padrao-frontend.md (sessão no front, "Preview da Fatia")
- esteira-frontend/DESIGN.md e PRODUCT.md (a página de indisponibilidade segue os tokens e o tom das páginas `sem-acesso` e `nao-encontrado`)

## Ideia
Quatro pontas soltas da B3 e da F0.5, todas na sessão:

1. **`invalid_grant` no refresh derrubava todas as sessões da pessoa**, mesmo quando era só refresh expirado ou SSO ocioso. Passa a encerrar **só a sessão que tentou renovar**. A reuse detection continua existindo, mas no Keycloak (rotação com revogação do token reusado); o BFF não precisa repeti-la derrubando os outros dispositivos.
2. **`auth.provedor-indisponivel` saía como 422** (`Failure`) porque o mapa da ADR-0003 não tinha 502/503. Ganha um tipo próprio e sai como **503**.
3. **`returnUrl` revalidado depois de decodificar**: `/%2f%2fevil.com`, `/%5cevil.com` e variantes com codificação dupla ou caractere de controle codificado voltam para `/`. Vale na API (fonte da verdade) e no espelho do front.
4. **Boot com o Keycloak fora do ar**: o app deixa de ficar em branco e mostra uma página de indisponibilidade fora do shell, com "Tentar de novo".

Fora desta fatia (ficam como pendência): rate limit em `/api/v1/auth/*`, cache do `/health`, `/metrics` e `/health` restritos por rede, cookie `__Host-` e HSTS, TLS no Keycloak e no Redis (pedido de infra), conferir `aud`/`iss` do `id_token`, `dotnet list package --vulnerable` no CI (itens (b) a (g) da pendência da B3); repetição de POST/PUT/DELETE depois do refresh (pendência da F0.5 que não está na linha da B4 no mapa); página de indisponibilidade para outras falhas do boot (API fora do ar, rede) — só `auth.provedor-indisponivel` ganha tratamento.

## Dados
N/A — nenhuma tabela, nenhuma migration. Estado de sessão continua só no Redis.

## Backend

### Decisões
- **Revogação do `invalid_grant`:** `FluxoSessao.TratarFalhaAsync` chama `sessoes.RevogarAsync(sessaoId)` (só a sessão do cookie) em vez de `RevogarTodasDoUsuarioAsync(sub)`. O log continua `Warning` sem token. O `AuthController.Refresh` já expira o cookie em todo 401. `RevogarTodasDoUsuarioAsync` sai da porta `ISessaoStore`, do adaptador Redis e dos fakes se ficar sem outro chamador (conferir com `grep`); se tiver, fica.
- **Status 503:** novo `TipoErro.Unavailable` → `503` em `MapaStatusErro` (`type: "Unavailable"` no `errors[]`). `auth.provedor-indisponivel` passa a usá-lo nos três pontos: `ProvedorOidcKeycloak` (falha de rede, timeout, 5xx e resposta sem `invalid_grant`, linhas 67 e 99), a trava de refresh que não liberou em 10 s (`FluxoSessao`) e qualquer outro ponto que o `grep` achar. A mensagem não muda. `gitlab.indisponivel` e afins **continuam 422**: ficam para uma fatia que mexa no GitLab.
- **Contrato:** `[ProducesResponseType<RespostaDeErro>(503)]` no `POST /auth/refresh` (sai o 422); o `esteira-api.d.ts` do front é regenerado do OpenAPI.
- **`returnUrl`:** `ReturnUrlSeguro.Normalizar` mantém as regras atuais sobre o texto recebido e **depois** decodifica por percent-encoding, até 3 rodadas ou até estabilizar, aplicando as mesmas regras a cada forma decodificada: começar com `/`, não ter `/` nem `\` na segunda posição, nenhum caractere de controle. Percent-encoding malformado (`%zz`, `%` no fim) → `/`. Passou, devolve o texto **original** (não o decodificado). O front de hoje já codifica o `returnUrl` ao chamar o login, então o valor que chega aqui já veio decodificado uma vez pelo ASP.NET; por isso `/%2f%2fevil.com` na URL do navegador chega como `/%2f%2fevil.com` e precisa da decodificação.
- Concorrência: N/A. Revogar uma sessão é idempotente; a corrida refresh × logout continua coberta pelo `AtualizarAsync` condicional da B3.

### Checklist
- [ ] `FluxoSessao`: `invalid_grant` revoga só a sessão do cookie; sem chamada a `RevogarTodasDoUsuarioAsync`.
- [ ] `TipoErro.Unavailable` + `MapaStatusErro` (503) + `auth.provedor-indisponivel` nos pontos acima; OpenAPI com 503 no refresh.
- [ ] `ReturnUrlSeguro` com a decodificação iterativa descrita.
- [ ] Docs: ADR-0003 (acrescenta `Unavailable` → 503 ao mapa), ADR-0004 e `docs/agents/padrao-api.md` (sessão: reuse detection fica no Keycloak, o BFF encerra só a sessão), `esteira-api/CLAUDE.md` se citar o comportamento antigo, `esteira-api/docs/PENDENCIAS.md` (itens (a) e "Status de erro do provedor" marcados `[x]`; (b) a (g) seguem abertos).

## Frontend

### Decisões
- **`AuthService.carregar`** captura o erro com `codigoDoErro === CODIGO.provedorIndisponivel`, marca o signal `indisponivel` e **não relança**. Qualquer outro erro (inclusive 5xx sem esse código) continua relançando como hoje. O `usuario()` segue `null`.
- **`authGuard`:** sem usuário e com `indisponivel()`, devolve um `UrlTree` para `/indisponivel?returnUrl=<url da navegação>` em vez de chamar `entrar()`; sem `indisponivel()`, comportamento de hoje.
- **Página `/indisponivel`** (`layout/pages/indisponivel.page.ts`), rota irmã do shell, **fora dele e sem `authGuard`**, título `Serviço de login indisponível — Esteira`. Mostra o aviso ("O serviço de login está indisponível. Tente de novo em instantes.") e o botão **Tentar de novo**. Ao clicar: `auth.carregar()`; com `usuario()` presente, `router.navigateByUrl(returnUrlSeguro(returnUrl))`; sem usuário e ainda `indisponivel()`, fica na página com o aviso atualizado; 401 segue o caminho normal (login). Botão desabilitado enquanto a tentativa corre. A rota sem guard também abre direto (é só uma página estática; o botão decide), o que serve ao preview.
- **Toast:** o `errorInterceptor` continua exibindo o `message` do `errors[]` de um 503; no boot isso aparece junto da página. Aceito; não há supressão especial.
- **Mid-sessão:** refresh que volta 503 continua indo para quem chamou, sem login e sem perder a sessão (comportamento da F0.5, agora com status 503).
- **`returnUrlSeguro` do front** ganha a mesma decodificação iterativa da API (3 rodadas; `decodeURIComponent` que lança `URIError` → `/`). A API continua sendo quem decide.
- **Preview:** `AuthApiService.preview` não muda (a sessão falsa já existe); a página abre direto em `/indisponivel`.
- UI: agente `ui` segue `DESIGN.md`, componentes spartan e os tokens; a página é centrada, sem shell, sem menu.

### Checklist
- [ ] `AuthService`: signal `indisponivel` e captura só do `auth.provedor-indisponivel`.
- [ ] `authGuard` com o desvio para `/indisponivel`; rota e `IndisponivelPage`.
- [ ] `returnUrlSeguro` com decodificação; `esteira-api.d.ts` regenerado (tipo `Unavailable`).
- [ ] `esteira-frontend/docs/PENDENCIAS.md`: "API revalida o `returnUrl`" e "Boot com o Keycloak fora do ar" marcados `[x]`.

## Infra
N/A — nenhuma chave nova, nenhum pedido ao `ai-infra`.

## Critérios (EARS)
1. Quando o Keycloak recusa o refresh com `invalid_grant`, a API deve encerrar **somente a sessão do cookie**, expirar o cookie e responder `401` `auth.sessao-invalida`; as outras sessões da mesma pessoa continuam válidas e conseguem renovar.
2. Se o Keycloak não responde no refresh (falha de rede, timeout, 5xx ou resposta sem `invalid_grant`), a API deve responder `503` `auth.provedor-indisponivel` (`errors[0].type = "Unavailable"`) e manter a sessão e o cookie intactos.
3. Se a trava de refresh da sessão não libera em 10 s, a API deve responder `503` `auth.provedor-indisponivel` sem chamar o Keycloak.
4. Se o `returnUrl` do login, depois de decodificado por percent-encoding (até 3 rodadas), não começa com `/`, começa com `//` ou `/\`, ou contém caractere de controle (exemplos: `/%2f%2fevil.com`, `/%5cevil.com`, `/%252f%252fevil.com`, `/%09/evil.com`, `/%0d%0aSet-Cookie`), a API deve usar `/` no lugar; o mesmo vale para percent-encoding malformado (`/%zz`).
5. Enquanto o `returnUrl` é um caminho da mesma origem mesmo depois de decodificado (`/fatias?x=a%20b`, `/aplicacoes/%C3%A9`), a API deve preservá-lo exatamente como veio, sem decodificar.
6. Quando o login é concluído com `returnUrl=/%2f%2fevil.com`, a API deve redirecionar o callback para `/`, nunca para fora da origem.
7. Quando o boot do front recebe `auth.provedor-indisponivel` do `me` ou do refresh, o app deve subir e levar a pessoa a `/indisponivel`, fora do shell, sem tela em branco e sem navegar para o login.
8. Quando a pessoa clica em "Tentar de novo" e a sessão volta, o front deve levá-la ao `returnUrl` seguro da navegação original (ou `/`); se a resposta é 401, ao login; se o provedor segue fora, deve permanecer na página com o aviso e o botão habilitado de novo.
9. Enquanto a tentativa de "Tentar de novo" está em andamento, o front deve manter o botão desabilitado e não disparar uma segunda tentativa.
10. Se o boot falha por qualquer outro motivo que não `auth.provedor-indisponivel`, o front deve relançar o erro como hoje (nenhum erro é engolido).
11. Quando um refresh no meio da sessão volta `503` `auth.provedor-indisponivel`, o front deve manter a pessoa na página, sem login, e devolver o erro à requisição original.
12. Se o `returnUrl` passado ao login do front, depois de decodificado, cai nas regras do critério 4, o front deve usar `/`; os caminhos legítimos do critério 5 passam sem alteração.
13. Se a página `/indisponivel` tem violação de acessibilidade detectável pelo axe, o build de E2E deve falhar; o aviso é anunciado a leitores de tela e o botão é alcançável por teclado.

## Testes
Todos levam a marca `B4` (`docs/agents/orchestration.md`, "Marca da fatia nos testes").

- **API, unidade** (`Esteira.Application.Tests`): `ReturnUrlSeguroTests` com os casos 4 e 5 (tabela de entradas, inclusive codificação dupla, controle codificado e malformado); `MapaStatusErro` cobre `Unavailable → 503` (critério 2).
- **API, integração** (`Esteira.Integration.Tests`, `RefreshLogoutHttpTests` e `ProvedorOidcKeycloakTests`, Redis real): critério 1 com **duas sessões da mesma pessoa** (a segunda segue renovando depois do `invalid_grant` da primeira), 2 (provedor falso lançando falha, 5xx e corpo sem `invalid_grant`), 3 (trava presa por outro dono), 6 (login ponta a ponta com `returnUrl` malicioso, `AllowAutoRedirect = false`). O teste antigo que esperava "revoga todas as sessões" é reescrito para o critério 1.
- **Front, unidade** (Vitest): `auth.service` (critérios 7 e 10), `authGuard` (desvio para `/indisponivel` com `returnUrl`), `IndisponivelPage` (8 e 9, com `AuthService` falso e `Router` falso), `sessao.interceptor` (11, com 503), `return-url.spec` (12).
- **Front, E2E** (Playwright, API simulada): boot com `me` devolvendo 401 `access-token-expired` e refresh devolvendo 503 → página `/indisponivel`; "Tentar de novo" com a API já respondendo → shell em `/`; `@B4` + axe na página (critério 13).
- **Preview:** a rota `/indisponivel` abre no build `preview`; sem dado falso novo.
