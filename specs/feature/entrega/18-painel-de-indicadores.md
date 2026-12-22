# 18 — Painel de indicadores da lista de Entregas

risco: alto   <!-- o painel agrega Entregas e ocupação de Projetos por papel na Aplicação: erro de escopo expõe número e nome de Projeto de outra Aplicação. Sem migração e sem dependência nova (gráficos em SVG, como no protótipo) -->
base: workspace@cd28a3b · esteira-api@b2c5420 · esteira-frontend@1b29bd6 · 2026-12-22
flag: sim   <!-- `Features:X2`: desligado, a rota do painel não existe e a tela não mostra a alternância Lista/Painel. Só vale com `Features:E1c` -->
preview: features/entregas — rota `/entregas?visao=painel`

## Contexto necessário
- CONTEXT-MAP.md (Entrega, Fluxo, Etapa, Fatia, Liberação, Rollback, Papéis)
- docs/adr/0002-paginacao.md (o painel não pagina), 0003-erros.md, 0009-agregados-e-ocupacao-do-ambiente.md (ocupação e fila), 0023-etapas-do-fluxo.md (estados da Etapa e do gate), 0014-identificadores.md, 0011-tempo-real-sse.md
- docs/agents/padrao-api.md (permissões, flags) · padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- specs/feature/entrega/15-lista-de-entregas.md (escopo por papel, filtro de Aplicação, o `Features:E1c`) · 03-analises-e-gate.md (decisão do gate) · 06-orquestracao-do-fluxo.md (ocupação, fila, Superado) · 07-versao-e-rotulo.md (versão) · 09-liberacao-e-flags.md · 17-aguardando-voce-e-email.md (contagem da caixa)
- docs/design/prototipos/prototipo-entregas.html (só a visão "Painel") e README.md · docs/design/principios.md
- esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md

## Ideia
A lista de Entregas (E1c) responde "o que existe". O painel responde "como estamos": quatro indicadores no topo, dois gráficos por semana (publicações em produção e resultado do gate), o tempo em cada Etapa e quem ocupa cada Ambiente de cada Projeto. É a segunda visão da mesma tela `/entregas`, com a alternância **Lista | Painel** do protótipo.

Decisões desta fatia:
- **Tudo calculado na leitura, sem tabela nova e sem migração.** Os números saem do que já está gravado: `Fluxo`, `EtapaFluxo` (`AtualizadaEm`, `DecididaEm`), `DecisaoDoGate` (`DecididaEm`), `OcupacaoAmbiente`, `FilaAmbiente` e a Entrega (`AbertaEm`, `Situacao`, `LiberacaoDecididaEm`).
- **Escopo igual ao da lista:** só as Aplicações em que a pessoa tem papel (o MOR vê todas); o seletor de Aplicações da E1c vale também aqui.
- **Janela de 8 semanas**, semanas de segunda a domingo (data em UTC), da mais antiga para a mais recente, a atual incluída (parcial). Semana sem dado vem com zero, nunca omitida.
- **Só Fluxos que valem:** Fluxo `Superado`, Fluxo cancelado (E6) e Entrega `Cancelada` não contam em nenhum indicador: publicação, tempo, gate, "Bloqueada ou com falha" nem a grade de Ambientes (QA ocupado ou bloqueado por Fluxo cancelado não aparece).
- **Gate = só `Liberado` e `Bloqueado`:** a decisão `Avisou` não é liberação nem bloqueio e não entra no gráfico.
- **Tempo em cada Etapa = intervalo entre a conclusão da Etapa anterior e a conclusão da própria** (Abertura: da abertura da Entrega à sua conclusão; Liberação: da conclusão de `prd` à decisão da Liberação). A Esteira não grava o início de cada Etapa; este é o intervalo que o dado permite. A tela diz "até concluir".
- **Gate = a decisão vigente** (a última gravada por Fluxo, Ambiente e momento): a que a Etapa mostra hoje. Decisão sobrescrita pela reexecução conta uma vez, pela última.
- **Hotfix conta como as demais Entregas** (sem separar).

Fica de **fora**:
- Histórico por Etapa (início e fim de cada tentativa), exportação, período escolhido pela pessoa, comparação entre Aplicações, meta ou alerta de indicador: fatia futura, se houver pedido.
- Atualização ao vivo (SSE): o painel se atualiza ao abrir, ao mudar filtro e no botão "Atualizar".
- Custo dos agentes (teto da X3) e vulnerabilidades: não são indicadores desta fatia.
- Ações a partir do painel (aprovar, reexecutar): quem decide continua na Entrega e em "Aguardando você".

## Dados
N/A. Sem migração: só leitura. Confira, ao implementar, se os índices existentes sustentam a janela de 8 semanas; índice novo, se faltar, é migração `expand` e entra como pendência da spec antes de ir à `main`.

## Backend
Controller novo `PainelDeEntregasController` (o da lista é de `Features:E1c`; este exige `E1b`, `E1c` e `X2`, no padrão do `ListaDeEntregasController`, `SemCorpo = true`), consulta em `Esteira.Data/Entregas` (`PainelDeEntregasQuery`, `EsteiraReadContext`, sem tracking), handler em `Esteira.Application/Entregas/Queries`.

- `GET /api/v1/entregas/painel?aplicacaoId=` (o filtro pode repetir). Sem paginação, sem `busca`. Resposta única:
  - `indicadores`: `abertas { total, aplicacoes }`, `aguardandoVoce { total, porTipo[] }` (**omitido** sem `Features:E3b`), `bloqueadasOuComFalha { total, entregas[{ id, nome, motivo }] }` (até 3 nomes; o total é completo) e `tempoMedioAteProducao { horas, amostra }` (`horas` nulo com `amostra` 0).
  - `publicacoesPorSemana[{ semana, total }]` e `gatePorSemana[{ semana, liberado, bloqueado }]`, 8 itens cada, `semana` a segunda-feira (`yyyy-MM-dd`).
  - `tempoPorEtapa[{ etapa, horas, amostra }]`: Abertura, QA, HML, PRD e Liberação, na ordem; `horas` nulo sem amostra.
  - `ambientes[{ projeto { id, nome }, aplicacao { id, nome }, qa, hml, prd }]`, cada Ambiente `{ estado, entregaId?, entregaNome?, versao? }`, `estado`: `livre`, `ocupado`, `bloqueado`, `em-fila`. `prd` sem ocupação traz a `versao` publicada mais recente do Projeto, se houver. QA não tem fila (o Artefato novo supera o anterior, ADR-0023); HML e PRD, um Fluxo por vez.
- **Definições** (uma só vez, em `Application`, usadas pela API e citadas nos testes):
  - *Aberta*: `Situacao = Aberta`. *Aguardando você*: a contagem de `Decisões` da caixa da E3b (mesma montagem, sem duplicar a regra). *Bloqueada ou com falha*: Entrega aberta com alguma Etapa `Bloqueada` ou `Falhou` num Fluxo não superado; `motivo` = o código da falha da Etapa.
  - *Publicação*: Fluxo não superado e não cancelado, de Entrega não cancelada, com a Etapa `prd` `Concluido`; a data é a conclusão dessa Etapa.
  - *Tempo até produção*: da abertura da Entrega à conclusão de `prd`, média dos Fluxos publicados nas 8 semanas, em horas.
  - *Gate*: `DecisaoDoGate` com `DecididaEm` na semana, agrupada por `Decisao` (liberado ou bloqueado).
- **Número de consultas constante**, qualquer que seja o volume: agregações no banco, nunca laço por Entrega.
- **Permissões:** o escopo é o mesmo do `Escopo` de `ListaDeEntregasQuery` (papéis da Aplicação; MOR todas). `aplicacaoId` sem papel ou inexistente = painel vazio (zeros, listas vazias), nunca erro que revele a existência.
- Concorrência: N/A (só leitura).

## Frontend
- A página `/entregas` ganha a alternância **Lista | Painel** (`role="tablist"`), com a escolha na URL (`?visao=painel`; padrão Lista). Sem a flag `X2` a alternância não aparece e `?visao=painel` cai na Lista. O seletor de Aplicações da lista vale nas duas visões e fica na URL.
- **Painel** conforme `prototipo-entregas.html`: quatro cartões, dois gráficos de colunas por semana, barras horizontais do tempo por Etapa e a grade "Quem está em cada ambiente". Gráficos em SVG puro (sem biblioteca nova), cores das séries pelos tokens do design (`--serie-a`, `--serie-b`), sem depender só de cor (rótulo e valor em texto, tabela equivalente para leitor de tela).
- Cartão "Aguardando você" leva à rota da E3b; cartão "Bloqueadas ou com falha" lista os nomes e cada um abre `/entregas/<id>`; célula ocupada da grade abre a Entrega. Sem a E3b, o cartão não aparece.
- Estados de carregando, sem dado (gráfico com mensagem "Sem publicações nas últimas 8 semanas") e erro (com "Tentar de novo"); nunca números antigos como se fossem atuais ao mudar de filtro. Botão "Atualizar".
- Tipos gerados do OpenAPI, camada API e service no padrão da feature (`lista-entregas-*`).
- Preview: sessão falsa e painel falso com os cenários do protótipo, tipados pelo OpenAPI gerado.
- Acessibilidade: gráficos com `role="img"` e `aria-label`, tabela alternativa oculta visualmente, tooltip também no foco do teclado.

## Infra
Flag `Features:X2` na API e no `features.json` do front, desligado. Nada mais.

## Critérios (EARS)
1. Quando uma pessoa com sessão pede o painel, a API deve calcular os indicadores só sobre as Entregas das Aplicações em que ela tem algum papel; para o MOR, todas.
2. Se `aplicacaoId` é de Aplicação em que a pessoa não tem papel, ou não existe, a API deve devolver o painel vazio (zeros e listas vazias), sem 403 nem 404.
3. Se o pedido não tem sessão, a API deve recusar com 401.
4. Enquanto `Features:X2` (ou `E1b`, ou `E1c`) está desligado, a rota deve responder 404 sem corpo, e o front não deve mostrar a alternância nem a visão.
5. Quando o painel é pedido, a API deve devolver exatamente 8 semanas em `publicacoesPorSemana` e em `gatePorSemana`, da mais antiga para a atual, com zero nas sem dado.
6. Quando há Fluxo com `prd` concluída na semana, a API deve contá-lo uma vez nas publicações dessa semana; Fluxo superado, Fluxo cancelado e Entrega cancelada não contam.
7. Quando há decisão do gate na semana, a API deve contá-la como liberado ou bloqueado; decisão sobrescrita pela reexecução conta só a vigente.
8. Quando há Fluxos publicados nas 8 semanas, a API deve devolver o tempo médio até produção e a amostra; sem nenhum, `horas` nulo e `amostra` 0.
9. Quando o painel é pedido, a API deve devolver o tempo médio até concluir cada Etapa (Abertura, QA, HML, PRD, Liberação) pelo intervalo desde a conclusão da anterior, ignorando Etapa pulada, e `horas` nulo sem amostra.
10. Quando há Etapa `Bloqueada` ou `Falhou` em Entrega aberta, a API deve contá-la em `bloqueadasOuComFalha` com o total completo e até 3 nomes.
11. Quando `Features:E3b` está ligado, a API deve devolver `aguardandoVoce` com o mesmo total de Decisões da caixa da pessoa; desligado, o campo é omitido.
12. Quando a grade de Ambientes é montada, a API deve mostrar por Projeto e Ambiente se está livre, ocupado (com a Entrega), bloqueado ou com Fluxo em fila, e a versão publicada em `prd` livre.
13. Quando o painel é pedido, o número de consultas ao banco deve ser o mesmo para 5 e para 500 Entregas.
14. Quando a pessoa abre `/entregas?visao=painel`, o front deve mostrar os quatro cartões, os dois gráficos por semana, o tempo por Etapa e a grade de Ambientes; a escolha de visão e de Aplicações volta ao recarregar a URL.
15. Quando a pessoa clica numa Entrega do painel (bloqueadas, célula da grade), o front deve abrir `/entregas/<id>`.
16. Enquanto carrega, sem dado ou com erro da API, o front deve mostrar o estado correspondente, sem números antigos como se fossem atuais.

## Testes
Todos com a marca `X2`.
- **Integração (PostgreSQL real):** 1, 2, 5, 6, 7, 8, 9, 10, 12 (semana de fronteira, segunda 00:00 UTC; Entrega de outra Aplicação; superado, Fluxo cancelado e Entrega cancelada); 13 (contagem de consultas).
- **Unitário:** definições de Aberta, Publicação, Bloqueada e intervalo por Etapa (Etapa pulada, reexecutada, hotfix).
- **API:** 3, 4, o contrato e o 11 (com `E3b` ligado e desligado).
- **Front:** 4 e 14 a 16 (alternância, URL, estados, tabela alternativa dos gráficos).
- **E2E + axe:** `/entregas?visao=painel` com os gráficos e a navegação até uma Entrega.
