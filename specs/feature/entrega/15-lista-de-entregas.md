# 15 — Lista paginada de Entregas

risco: alto   <!-- quem vê cada Entrega é decidido por papel na Aplicação: erro aqui expõe Entrega de outra Aplicação. Sem migração e sem dependência nova -->
base: workspace@fbe90ac · esteira-api@a17cd8e · esteira-frontend@69f59c2 · 2026-12-21
flag: sim   <!-- `Features:E1c`: desligado, as rotas e a tela não existem. Só vale com `Features:E1b` (o destino de cada linha) -->
preview: features/entregas — rota `/entregas`

## Contexto necessário
- CONTEXT-MAP.md (Entrega, Fluxo, Fatia, Etapa, Liberação, Rollback, Papéis)
- docs/adr/0002-paginacao.md, 0023-etapas-do-fluxo.md (estados da Etapa e da Entrega), 0003-erros.md, 0014-identificadores.md, 0004-autenticacao-bff.md
- docs/agents/padrao-api.md (paginação, erros, permissões, flags) · padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- specs/feature/entrega/02-tela-da-entrega.md (leitura, estados, faixa) · 04-excecoes.md (lista com grupos, contagens, busca e escopo por papel) · 11-cancelamento-e-rollback.md (`Cancelada`, `em-rollback`) · 09-liberacao-e-flags.md (estado com Liberação)
- docs/design/prototipos/prototipo-entregas.html (só a visão "Lista") e README.md · docs/design/principios.md
- esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md

## Ideia
Hoje só se chega a uma Entrega pelo link dela. A E1c entrega a tela `/entregas`: a lista paginada das Entregas das Aplicações em que a pessoa tem papel (o MOR vê todas), com abas, busca, filtro de Aplicação e, por linha, as Etapas de cada Fluxo, o estado e de quem é a vez. A linha abre a Entrega.

Decisões desta fatia:
- **Sem endpoint de permissões** (decidido pelo humano em 2026-12-21). A linha do mapa pedia `GET /api/fluxo-deploy/{id}/permissoes`; a necessidade já é atendida por `permissoes` de cada Fluxo em `GET /api/v1/entregas/{id}` (desde a E3). A lista não tem botão de ação. A pendência correspondente na `esteira-api` é marcada como feita.
- **Abas pela situação gravada:** Abertas = `Aberta`; Concluídas = `Encerrada`, menos as superadas; Canceladas = `Cancelada`, mais as `Encerrada` com todos os Fluxos superados (o protótipo as põe ali); Todas. O filtro é feito no banco.
- **Estado exibido é o calculado** (o mesmo da tela da Entrega). Entrega `Cancelada` mostra "Cancelada": o cálculo não tem esse estado.

Fica de **fora**:
- Visão "Painel" (indicadores e gráficos): **X2**.
- "Pedir hotfix", bloco "Hotfixes pedidos" e marca de hotfix na linha: **E3c**.
- "Você" na coluna Vez e a caixa "Aguardando você": **E3b**.
- Atualização ao vivo da lista (SSE): a lista se atualiza ao abrir e ao mudar filtro ou página.
- Versão prevista na linha: só a versão já atribuída.

## Dados
N/A. Sem migração: só leitura do que já existe.

## Backend
Controller novo (o `EntregasController` é todo de `Features:E1b`), consulta em `Esteira.Data/Entregas`, handlers em `Esteira.Application/Entregas/Queries`, no padrão de `ExcecaoQuery` e `ExcecoesController`.

- `GET /api/v1/entregas?grupo=&aplicacaoId=&busca=` com `X-Page`/`X-Page-Size` e os quatro headers de resposta. `grupo`: `abertas` (padrão), `concluidas`, `canceladas`, `todas`. `aplicacaoId` pode repetir. Ordem: `AbertaEm` decrescente, desempate por `Id`.
- `GET /api/v1/entregas/contagens?aplicacaoId=&busca=`: o total de cada grupo com o mesmo escopo e filtros.
- `busca`: nome da Entrega, código de Fatia ou versão atribuída, sem diferenciar maiúsculas, curingas escapados.
- **Item:** `id`, `nome` (nulo nas antigas), `aplicacao {id, nome}`, `situacao` (`aberta`, `concluida`, `cancelada`), `estado`, `vezDe`, `atualizadaEm` (o mais recente entre a abertura, as Etapas e a decisão da Liberação), `liberacao` (`nao-iniciada`, `aguardando`, `liberando`, `liberada`, `falha`; omitido sem `Features:E7`), `fatias` (códigos) e `fluxos[{projeto {id, nome}, estado, versao, etapas[{etapa, estado}]}]`.
- `estado` e `vezDe` seguem as mesmas regras e flags de `ObterEntregaHandler` (E4, E6, E7). Fila, Liberação e rollback são lidos em lote para a página: o número de consultas não cresce com o número de Entregas.
- Concorrência: N/A (só leitura).

## Frontend
- Rota `entregas` (`featureGuard`, `E1c`), item de menu "Entregas"; tipos gerados do OpenAPI; camada API e service no padrão da feature.
- Linha conforme o protótipo: nome (sem nome, os códigos das Fatias), Aplicação, por Fluxo o Projeto, a versão e as Etapas Abertura → QA → HML → PRD → Liberação, estado, vez e "há X". Sem o identificador `E-nn` do protótipo (a Entrega não tem número). Estados e ícones reusam `entregas.apresentacao`.
- Filtros: abas com contagem, busca, seletor de Aplicações com busca e várias escolhas (reusar o `filtro-aplicacoes` do Painel). Aba, busca, Aplicações e página moram na URL.
- Paginação no padrão das outras listas. Carregando, vazio e erro tratados. "Escolher Fatias" leva a `/fatias` quando a rota existe.
- Preview: sessão falsa e Entregas falsas cobrindo os estados.

## Infra
Flag `Features:E1c` na API e no `features.json` do front, desligado. Nada mais.

## Critérios (EARS)
1. Quando uma pessoa com sessão pede a lista, a API deve devolver só as Entregas das Aplicações em que ela tem algum papel; para o MOR, todas.
2. Se `aplicacaoId` é de Aplicação em que a pessoa não tem papel, ou não existe, a API deve devolver lista vazia e contagens zero.
3. Se o pedido não tem sessão, a API deve recusar com 401.
4. Quando a lista é pedida, a API deve devolver o array puro, os headers `X-Total-Count`, `X-Total-Pages`, `X-Page` e `X-Page-Size`, da Entrega aberta há menos tempo para a mais antiga.
5. Se a paginação ou o `grupo` é inválido, a API deve recusar com 400, sem corrigir em silêncio.
6. Quando um `grupo` é pedido, a API deve aplicar a regra das abas acima, e as contagens devem bater com os totais de cada grupo sob os mesmos filtros.
7. Quando há `busca`, a API deve devolver as Entregas em que o nome, um código de Fatia ou uma versão atribuída contém o texto, tratando `%` e `_` como texto.
8. Quando a API devolve uma Entrega na lista, `estado`, `vezDe` e o estado de cada Fluxo devem ser iguais aos da leitura daquela Entrega, inclusive com rollback, fila e Liberação.
9. Enquanto `Features:E1c` está desligado, as duas rotas não existem (404) e o front não mostra o menu nem a tela.
10. Quando a pessoa abre `/entregas`, o front deve mostrar a aba Abertas com as contagens das quatro abas e, por linha, os Fluxos com as Etapas, o estado, a vez e há quanto tempo.
11. Quando a pessoa muda aba, busca, Aplicações ou página, o front deve refletir a escolha na URL e restaurá-la ao recarregar; mudar filtro volta à página 1.
12. Quando a pessoa clica numa linha, o front deve abrir `/entregas/<id>`.
13. Enquanto carrega, sem resultado ou com erro da API, o front deve mostrar o estado correspondente, sem lista antiga como se fosse atual.

## Testes
Todos com a marca `E1c`.
- **Integração (PostgreSQL real):** critérios 1, 2, 4, 6, 7; número de consultas constante por página.
- **Unitário:** 8 (mesmos cenários de estado nas duas leituras).
- **API:** 3, 5, 9 e o contrato do item.
- **Front:** 9 a 13.
- **E2E + axe:** `/entregas` com as abas, a busca e a navegação até a Entrega.
