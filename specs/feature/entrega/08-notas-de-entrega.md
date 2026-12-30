# 08 — Notas de entrega: montadas pela Esteira quando o QA do Fluxo começa, com insumos do CI e edição na tela da Entrega

risco: alto   <!-- migração de banco (duas tabelas novas); campo novo opcional num corpo que o template-ci envia (`esteira-resultado`); texto de terceiro (insumos do CI) gravado e exibido -->
base: workspace@2d973f4 · esteira-api@0b73cba · esteira-frontend@c086b11 · 2026-12-13
flag: sim   <!-- `Features:E5`: desligado, a Esteira se comporta como na E4b (nenhuma Nota gerada, insumos aceitos e descartados sem erro, rotas novas respondem 404, a seção some da tela). Só vale com `Features:E4` ligado -->
preview: features/entregas — rota `/entregas/<id de exemplo>` (Fluxo com Etapa hml, com e sem Notas)

## Contexto necessário
- CONTEXT-MAP.md (Notas de entrega, Fluxo, Etapa, Artefato, Fatia, Papéis, Liberação)
- docs/adr/0021-esteira-autoridade-do-processo.md, 0023-etapas-do-fluxo.md (HML), 0012-agentes-no-ci.md e 0017 (o agente de texto **não** entra aqui), 0025-refinamentos-nomes-fatia-sem-flag-e-travas.md, 0003-erros.md
- docs/agents/padrao-api.md (erros, permissões, flags, concorrência) · docs/agents/padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/CLAUDE.md · esteira-frontend/DESIGN.md
- docs/contrato-gate-e-resultado.md (corpo do `esteira-resultado`; este arquivo ganha o campo novo) · docs/mudancas-template.md (item 5.1)
- docs/design/prototipos/prototipo-entrega.html (seção "Notas de entrega" do Fluxo em HML) e `prototipo-painel-fatias.html` (gaveta de Liberação, só para o formato do texto; a gaveta é da E7) · docs/design/principios.md
- specs/feature/entrega/03-analises-e-gate.md (Análise, `esteira-resultado`), 06-orquestracao-do-fluxo.md (`permissoes` da leitura, Etapa hml), 07-versao-e-rotulo.md (padrão de rota, flag e concorrência), 07-tela-do-fluxo-orquestrado.md (painel da Etapa e gaveta que esta fatia imita)
- esteira-api/src/Esteira.Application/Fatias (`LeitorDoMapa`, `LeitorDeSpec`: de onde vêm título e Ideia da Fatia) · esteira-api/docs/PENDENCIAS.md · esteira-frontend/docs/PENDENCIAS.md

## Pré-requisito de execução
Nenhum bloqueante. O item 5.1 do `template-ci` (exportar OpenAPI e rotas, screenshots do agente de qa e mandá-los no `esteira-resultado`) **não** é pré-requisito: a Esteira aceita o campo novo, e sem ele as Notas saem só com as Fatias. Ao fim da fatia, abrir a issue do 5.1 no `template-ci` com `/issue-ai` (pendência em `docs/mudancas-template.md`).

## Ideia
O aprovador de negócio precisa ler, na Liberação, **o que mudou** em linguagem de produto. A E5 faz essas Notas existirem: quando o QA do Fluxo começa a Esteira as monta, por Fatia, e o Aprovador técnico ou Membro pode ajustar o texto na tela da Entrega.

Decisões desta fatia (grill de 2026-12-12; ADRs e padrões não as fecham):
- **Texto montado pela Esteira, sem IA.** Para cada Fatia do Fluxo (`FluxoFatia`): **título** = o da linha do mapa (`LeitorDoMapa`), **texto** = o primeiro parágrafo da seção `## Ideia` da spec da Fatia (`LeitorDeSpec`). Sem spec legível ou sem seção Ideia, o texto é o título. Um agente que reescreve em linguagem de produto depende do `agent-runner` (item 8 do template) e fica para depois; a Análise `tipo: agente` continua só registrando.
- **Gerada quando a Etapa `qa` do Fluxo começa** (vale também para Aplicação sem HML), **depois** do commit da Etapa e fora da transação (lê o GitLab). Falha de leitura **não** trava o Fluxo: as Notas ficam `pendente` e o botão **Gerar notas** tenta de novo. Gerar só cria o que falta; nunca sobrescreve texto editado.
- **Mudanças técnicas = insumos do CI, por Fluxo (não por Fatia):** o diff de endpoints (oasdiff do OpenAPI), o diff de rotas Angular e os links de screenshots do agente de qa vêm num campo **opcional** novo do `esteira-resultado` (`notas`). Última gravação por Fluxo vence. Sem campo, a seção "Mudanças técnicas" some. São texto de terceiro: gravado e devolvido como texto puro, nunca em log.
- **Edição na tela da Entrega.** Membro, Aprovador técnico ou MOR editam o texto de cada Nota enquanto o Fluxo não é Superado. **Regenerar** uma Nota descarta a edição e volta ao texto montado, com confirmação. Toda edição e regeneração é auditada (quem, quando). A E7 trava a edição ao liberar, e a lê na gaveta de Liberação.
- Notas são **por Fluxo**: dois Fluxos de uma Entrega têm Notas independentes (um Fluxo por Projeto, cada um com as suas Fatias).

Fica de **fora** (e em qual fatia entra):
- Gaveta de Liberação, travar a edição ao liberar e publicar as Notas com a versão: **E7**.
- Agente que escreve ou reescreve o texto: depois do `agent-runner` (item 8 do template). Conferência de escopo (issues e MRs sem Fatia): item 9 do template + fatia própria.
- Exportar OpenAPI/rotas e screenshots no CI (item 5.1): issue no `template-ci`, via `/issue-ai`.
- Notificação por e-mail de "Notas prontas": fatia de notificações.
- Projetos da própria Esteira (`ESTEIRA_FALLBACK=true`) seguem fora do esquema (ADR-0025).

## Dados
Migration (schema `esteira`), expand-only:

| Tabela / campo | Regras |
|---|---|
| `NotaDeEntrega` | `Id`, `FluxoId`, `CodigoFatia` (maiúsculo, igual ao `FluxoFatia`), `Titulo` (até 200), `Texto` (até 4000), `Origem` (`gerada` \| `editada`), `GeradaEm`, `EditadaEm?`, `EditadaPorSub?`, `EditadaPorNome?`, `Versao` (int, token de concorrência) |
| Índice único `NotaDeEntrega(FluxoId, CodigoFatia)` | defesa final contra duas gerações simultâneas |
| `InsumoDasNotas` | `FluxoId` (único), `Endpoints` (jsonb: até 200 `{metodo, caminho, mudanca, resumo?}`), `Rotas` (jsonb: até 200 `{caminho, mudanca}`), `Screenshots` (jsonb: até 20 `{rota, url}`), `RecebidoEm` |
| `Fluxo.NotasGeradasEm?` | preenchido quando a primeira geração completa termina; nulo = `pendente` (se a Etapa qa já começou) |

`mudanca` ∈ `adicionado` \| `alterado` \| `removido`. `url` só `https`, até 500 caracteres. Texto de Nota e de insumo é texto puro (sem HTML interpretado).

## Backend
- **Geração:** serviço `GeradorDeNotas`, chamado pelo tratamento do `esteira-abrir` do `hml` depois do commit e pela rota **Gerar**. Lê o mapa e a spec de cada Fatia pelas portas existentes (`IGitLab`), monta título e texto, grava só as Notas que faltam (índice único: a segunda gravação simultânea vira no-op, nunca erro 500). GitLab fora do ar → nada gravado, leitura devolve `pendente`.
- **Insumos:** `esteira-resultado` aceita `notas` opcional no corpo (só em `env` `qa` ou `hml`); valida limites e formato, **substitui** o `InsumoDasNotas` do Fluxo e não muda a decisão da Etapa. Campo mal formado → `422 pipeline.corpo-invalido`, sem gravar nada (como o resto do corpo). Flag desligado: aceita e descarta.
- **Rotas** (`/api/v1/entregas/{entregaId}/fluxos/{fluxoId}`, flag `Features:E5`, desligado → 404):
  - `GET .../notas` → `{ estado: 'indisponivel' | 'pendente' | 'pronta', notas: [{ codigoFatia, titulo, texto, origem, editadaPor?, editadaEm?, versao }], mudancasTecnicas: { endpoints, rotas, screenshots, recebidoEm } | null, permissoes: { podeEditar, podeGerar } }`. `indisponivel` = Etapa `hml` ainda não começou. Papel qualquer na Aplicação ou MOR.
  - `POST .../notas/gerar` → cria as Notas que faltam; `409 notas.fluxo-sem-hml` antes do hml.
  - `PUT .../notas/{codigoFatia}` com `{ texto, versao }` → grava a edição (`Origem = editada`); `422 notas.texto-invalido` (vazio ou > 4000); `409 notas.conflito-de-edicao` se a `versao` não é a atual.
  - `POST .../notas/{codigoFatia}/regenerar` → volta ao texto montado, `Origem = gerada`, `Versao + 1`.
  - Fluxo Superado: escrita recusada com `409 notas.fluxo-superado`; leitura continua. Nota inexistente: `404 notas.nao-encontrada`.
- **Permissão:** operação nova `EditarNotas` (Membro, Aprovador técnico ou MOR); `Ver` para a leitura. Papel insuficiente → `403 acesso.papel-insuficiente`. Nada de papel decidido pelo front.
- **Auditoria:** editar e regenerar gravam `RegistroAuditoria` (quem, Fluxo, Fatia). O texto não vai ao log.
- **Concorrência:** os caminhos de escrita são **geração (esteira-abrir e rota Gerar)**, **edição da Nota**, **regeneração da Nota** e **gravação dos insumos pelo `esteira-resultado`**. A Nota usa `Versao` como token (edição e regeneração: uma das duas simultâneas vence, a outra recebe `409 notas.conflito-de-edicao`, nunca 500); a geração usa o índice único; os insumos usam o índice único em `FluxoId` com substituição (última vence, sem erro).

## Frontend
- Seção **Notas de entrega** no painel do Fluxo, visível quando `notas.estado` ≠ `indisponivel` e o flag `Features:E5` está ligado: uma Nota por Fatia (título e texto), selo "editada por <nome>" quando `origem = editada`, **Editar** (textarea inline, contador de 4000, Salvar e Cancelar), **Regenerar** (confirmação simples; avisa que descarta a edição) e **Gerar notas** quando `pendente`. Botões ausentes ou desativados com o motivo no `title` conforme `permissoes`.
- Bloco **Mudanças técnicas** (só se vier): endpoints e rotas agrupados por `mudanca`, screenshots como links `https` com `rel="noopener noreferrer"` e `target="_blank"`. Tudo como texto (nunca `innerHTML`).
- Estados: carregando, vazio ("As Notas saem quando o Fluxo chega ao HML"), pendente com **Gerar notas**, erro com mensagem da API, conflito de edição com "recarregar".
- Camadas do `padrao-frontend.md`: serviço de API + serviço de feature + componente; tipos do OpenAPI gerado; preview com cenários (sem notas, pendente, pronta, editada, com mudanças técnicas, sem permissão). Acessibilidade: foco no textarea ao editar, `aria-live` no salvar, axe sem violação.

## Infra
N/A. Nenhuma chave nova de configuração. Documentação: `docs/contrato-gate-e-resultado.md` ganha o campo `notas` (formato, limites, erros) e `docs/mudancas-template.md` (5.1) aponta para ele como contrato do que o CI deve enviar.

## Critérios (EARS)
1. Quando a Etapa `hml` de um Fluxo começa (`esteira-abrir` aceito) e `Features:E5` está ligado, a Esteira deve gravar uma Nota por Fatia do Fluxo, com o título da linha do mapa e, como texto, o primeiro parágrafo da seção `## Ideia` da spec (ou o título se a spec não tem Ideia legível).
2. Se o GitLab estiver indisponível ao gerar, a Esteira deve manter o Fluxo e a Etapa `hml` intactos, não gravar Nota e devolver `estado: pendente` na leitura.
3. Quando o Membro, o Aprovador técnico ou o MOR aciona **Gerar notas**, a Esteira deve criar só as Notas que faltam e nunca sobrescrever uma Nota existente, editada ou não.
4. Se **Gerar** é pedido antes de a Etapa `hml` começar, a Esteira deve recusar com `409 notas.fluxo-sem-hml`.
5. Quando o `esteira-resultado` de `qa` ou `hml` traz `notas` válido, a Esteira deve substituir os insumos do Fluxo, sem alterar a decisão nem o estado da Etapa.
6. Se `notas` excede os limites (200 endpoints, 200 rotas, 20 screenshots), tem `mudanca` desconhecida ou `url` que não é `https`, a Esteira deve recusar o corpo todo com `422 pipeline.corpo-invalido`, sem gravar nada.
7. Quando o corpo do `esteira-resultado` não traz `notas`, a Esteira deve se comportar como na E4b e a leitura deve devolver `mudancasTecnicas: null`.
8. Quando o editor salva `texto` com a `versao` atual, a Esteira deve gravar a edição (`origem: editada`, quem e quando), subir a `versao` e registrar na auditoria.
9. Se o `texto` é vazio ou tem mais de 4000 caracteres, a Esteira deve recusar com `422 notas.texto-invalido` e não gravar.
10. Se duas edições ou regenerações da mesma Nota chegam com a mesma `versao`, a Esteira deve aceitar uma e recusar a outra com `409 notas.conflito-de-edicao`, nunca 500; se duas gerações do mesmo Fluxo correm juntas, as Notas não devem duplicar.
11. Quando o editor aciona **Regenerar** numa Nota, a Esteira deve restaurar o texto montado, voltar `origem` para `gerada`, subir a `versao` e registrar na auditoria.
12. Se o papel do usuário não é Membro, Aprovador técnico nem MOR, a Esteira deve recusar editar, gerar e regenerar com `403 acesso.papel-insuficiente`, e a tela deve mostrar os botões desativados com o motivo.
13. Enquanto o Fluxo é Superado, a Esteira deve recusar editar, gerar e regenerar com `409 notas.fluxo-superado` e continuar devolvendo a leitura.
14. Enquanto `Features:E5` está desligado, a Esteira deve responder 404 nas rotas de Notas, aceitar e descartar `notas` do `esteira-resultado` e a tela não deve mostrar a seção.
15. Quando a leitura é pedida antes de a Etapa `hml` começar, a Esteira deve devolver `estado: indisponivel` e nenhuma Nota, e a tela deve mostrar o texto de espera.
16. Quando a tela mostra uma Nota, um insumo ou um link, ela deve tratá-los como texto puro e só abrir links `https` com `rel="noopener noreferrer"`.
17. Quando a fatia fecha, o workspace deve ter `docs/contrato-gate-e-resultado.md` com o campo `notas` documentado e `docs/mudancas-template.md` (5.1) apontando para ele, e o documento OpenAPI deve listar as rotas novas e o campo.

## Testes
Marca `E5` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio (xUnit):** `NotaDeEntrega` (criar, editar, regenerar, `Versao`, limites do texto) (1, 8, 9, 11); validação dos insumos (limites, `mudanca`, `url` https) (5, 6).
- **Aplicação:** `GeradorDeNotas` com GitLab falso (spec com e sem Ideia, GitLab fora, só cria o que falta) (1–4); editar com papéis, versão e Superado (8, 9, 12, 13); gravação dos insumos pelo `esteira-resultado` sem mudar a Etapa, com e sem o campo (5–7); flag desligado (14).
- **Integração (PostgreSQL real):** migração expand-only e índices únicos; corridas com barreira nas duas chamadas de cada par do critério 10 (edição×edição, edição×regeneração, geração×geração, insumos×insumos); leitura `indisponivel`/`pendente`/`pronta` (2, 15); contrato OpenAPI das rotas e do campo `notas` (17).
- **API (HTTP):** `403`/`404`/`409`/`422` das rotas novas e do corpo do `esteira-resultado` (4, 6, 9, 12–14).
- **Front (Vitest/Angular):** serviço de API e de feature, componente (editar, regenerar, gerar, conflito, sem permissão, flag desligado, estados), texto puro e links `https` (8, 11, 12, 15, 16); preview com os cenários; axe na tela da Entrega com a seção.
