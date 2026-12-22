# 01 — X7: Saúde do frontend

risco: baixo   <!-- sem auth, permissão, migração ou dependência nova; na API muda só o nome de tipos do contrato -->
base: workspace@ff1b8c9 · esteira-api@319b541 · esteira-frontend@1d8eccd · 2026-12-22
flag: não   <!-- correção e dívida técnica -->
preview: features/entregas — rota `/entregas?visao=painel`

## Contexto necessário
- esteira-frontend/docs/PENDENCIAS.md (seções "Da E1c" e "Da X2") · esteira-frontend/CLAUDE.md · esteira-frontend/DESIGN.md
- docs/agents/padrao-api.md (contrato OpenAPI) · padrao-frontend.md
- specs/feature/entrega/18-painel-de-indicadores.md (gráfico e alternância Lista | Painel)
- A área isolada da X7 só tem o `esteira-frontend`: criar o worktree da `esteira-api` na mesma pasta, branch `feature/x7-saude-do-frontend` a partir de `origin/main`.

## Ideia
A suíte E2E e a geração de tipos voltam a ser confiáveis: verdes na `main`, sem exceção de acessibilidade e sem tipo editado à mão. Fecha também as duas pendências que sobraram da X2.

O que foi medido em 2026-12-22 (`esteira-frontend@1d8eccd`):
- **13 E2E falham** sem API na 5105 (a pendência registrava 12): `shell` 5, `reversao` 3, `excecoes` 3, `inicio` 1, `aguardando-folha` 1.
- **34 falham com uma API real ligada na 5105**: o servidor do E2E usa o `proxy.conf.json` de dev, então chamada sem mock vai para a API da máquina.
- **Toaster:** o `<ol data-sonner-toaster>` tem filho `<brn-sonner-toast>` (regra `list` do axe), e 17 arquivos de E2E excluem o toaster da varredura.
- **Contrato:** `LiberacaoDaFatiaDto` (com campos diferentes na leitura da Entrega e no Painel de Fatias) e `MotivoRequest` (Entregas e Exceções) existem duas vezes na API. No `esteira-api.d.ts` sobra uma só `LiberacaoDaFatiaDto`, então um dos dois contratos está errado.

Decisões desta fatia:
- A X7 é **api + frontend** (o mapa previa só frontend).
- **E2E que falha:** o produto é corrigido, salvo quando uma spec mudou o comportamento de propósito; aí o teste é atualizado e o commit cita a spec. Não se pula, apaga nem afrouxa asserção para ficar verde.
- **Voltar do Painel à Lista restaura** busca, aba e página.

Fica de **fora**: E2E no CI (o repositório não tem `.gitlab-ci.yml`; é assunto do template), as outras pendências de `esteira-frontend/docs/PENDENCIAS.md`, e `esteira-api/docs/pendencias-x2.md` (X6).

## Dados
N/A.

## Backend
- Renomear os tipos repetidos para que cada schema do OpenAPI `v1` tenha um só tipo por trás: `LiberacaoDaFatiaDto` em `Entregas/Queries/Obter/ObterEntregaQuery.cs` e `Fatias/PainelDtos.cs`; `MotivoRequest` em `EntregasController.cs` e `ExcecoesController.cs`. O JSON trafegado não muda (nomes de propriedade, valores, status).
- Teste que falha quando dois tipos diferentes do contrato têm o mesmo nome simples (documentos `v1` e `pipeline-v2`), no padrão dos testes de OpenAPI de `test/Esteira.Integration.Tests`.
- Se a regeneração mostrar outra causa de quebra além dos nomes, ela é corrigida na API, nunca no `.d.ts`.
- Concorrência: N/A.

## Frontend
- **Tipos:** regenerar `src/app/core/api/esteira-api.d.ts` com `npm run generate:api-types` sobre a API desta branch e ajustar os apelidos (`entregas.tipos.ts`, `excecoes.tipos.ts`, tipos do Painel de Fatias) e os `*.preview.ts`.
- **E2E isolado:** `playwright.config.ts` sobe servidor próprio, em porta própria, com proxy que não alcança API nenhuma, sem reaproveitar um `ng serve` de desenvolvimento.
- **Toaster:** corrigir em `shared/ui/sonner` e remover todo `exclude('[data-sonner-toaster]')` e o parâmetro `semToaster`.
- **Gráfico de colunas** (`grafico-colunas.component.ts`): o nome acessível do grupo fica só com o título; cada coluna mantém o seu; a tabela `sr-only` é o equivalente textual.
- **Lista | Painel** (`entregas-lista.page.ts`): guardar a consulta da Lista enquanto o Painel está aberto.

## Infra
N/A.

## Critérios (EARS)
1. A `esteira-api` deve publicar, em cada documento OpenAPI, um schema distinto para cada tipo distinto, e o teste deve falhar quando dois tipos do contrato tiverem o mesmo nome.
2. Quando os tipos forem renomeados, a `esteira-api` deve manter o mesmo JSON nas respostas e aceitar os mesmos corpos de requisição.
3. Quando `npm run generate:api-types` rodar contra a API desta branch, o `esteira-api.d.ts` gerado, sem nenhuma edição à mão, deve passar em `ng build`, `ng build -c preview`, `ng lint` e `ng test`.
4. Quando a suíte E2E rodar, o resultado deve ser o mesmo com ou sem uma API ligada na 5105 e um `ng serve` aberto na 4200.
5. Enquanto houver um toast visível, a tela deve passar no axe (WCAG 2.1 AA) sem excluir o toaster.
6. Quando `npm run e2e` rodar na branch, todos os testes devem passar, sem `skip`, `fixme` ou `only` e sem exclusão de elemento na varredura do axe.
7. Quando um leitor de tela percorrer um gráfico de colunas do Painel, o nome do grupo deve ser só o título, sem a lista de semanas e valores.
8. Quando a pessoa for da Lista ao Painel e voltar pela alternância, a tela deve restaurar busca, aba e página da Lista.
9. Se o filtro de Aplicação mudar no Painel, a Lista deve voltar com o filtro novo, mantendo busca e aba, na página 1.

## Testes
- **API (integração):** 1 (nomes únicos nos dois documentos) e 2 (leitura da Entrega, Painel de Fatias, recusar e revogar Exceção com o mesmo JSON de antes; testes existentes passam).
- **Front:** 3 (build, lint, unitários); 7 (unitário do gráfico); 8 e 9 (unitário da página).
- **E2E:** 4 (rodar com e sem API na 5105); 5 (toast de erro visível + axe); 6 (suíte inteira); 8 (ida e volta no Painel).
- Testes novos levam a marca `X7`.
