# 10 — Tela da Liberação: Notas, Fatias com caixa, Liberar selecionadas e estado do flag por Ambiente

risco: baixo   <!-- só front; nenhuma regra de papel nova (tudo vem de `permissoes`), nenhum segredo, nenhuma dependência nova. A ação perigosa (ligar flag em produção) é da API (E7), que decide e recusa -->
base: workspace@12c9d48 · esteira-api@0491cb6 · esteira-frontend@a8563d4 · 2026-12-18
flag: sim   <!-- `Features:E7c`: desligado, a tela se comporta como na E5 (sem seção Liberação, sem estado do flag, sem Desligar/Reaplicar). Os dados vêm da API só com `Features:E4` e `Features:E7` ligados -->
preview: features/entregas — rota `/entregas/<id de exemplo>` (cenário "Publicada, aguardando Liberação")

## Contexto necessário
- CONTEXT-MAP.md (Liberação, Feature flag, Fatia, Aguardando liberação, Notas de entrega, Papéis, Ambiente)
- docs/adr/0019-feature-flags-e-liberacao.md, 0023-etapas-do-fluxo.md (Etapa 5, "Dependência entre Projetos", "Papéis por etapa", "Estados"), 0025-refinamentos-nomes-fatia-sem-flag-e-travas.md ("Fatia sem flag", "Flags"), 0026 (flags ligados por padrão: vale para a chave `Features:E7c` do front), 0003-erros.md
- docs/agents/padrao-frontend.md (camadas, flag no front, permissão) · esteira-frontend/CLAUDE.md · esteira-frontend/DESIGN.md
- docs/design/prototipos/prototipo-entrega.html (cenário "Publicada, aguardando Liberação": função `detLib` e `abreExcluir`) e README.md · docs/design/principios.md
- specs/feature/entrega/09-liberacao-e-flags.md (**fonte dos nomes de campo, rotas, códigos de erro e `permissoes`**) · 08-notas-de-entrega.md (Notas por Fluxo, componente já existente) · 07-tela-do-fluxo-orquestrado.md (gaveta, faixa e painel que esta fatia imita) · 05-aprovacoes-e-atalho.md (autoaprovação do MOR)
- esteira-frontend/docs/PENDENCIAS.md

## Pré-requisito de execução
`esteira-api` com a E7 mergeada na `main` (MR !27, feito). `npm run generate:api-types` com a API rodando **antes** do primeiro ticket: o `esteira-api.d.ts` atual não traz os campos da E7. Campo que a spec 09 cita e o contrato gerado não tem → pare e registre pendência na `esteira-api`; nunca declare tipo à mão.

## Ideia
A API da E7 já decide, aplica e lê (`POST .../liberacao`, `.../liberacao/reexecutar`, `.../flag/desligar`, `.../flag/reaplicar`, campos `liberacao`, `flagsDeProducao`, `permissoes.podeLiberar/podeDesligar/podeReaplicar`, `vezDe: aprovador-de-negocio`). Esta fatia só os **mostra e aciona** na tela da Entrega:

- **Seção Liberação** (a 5ª etapa da Entrega, aberta pelo cartão **Liberação** do mapa; já vem aberta quando a Entrega está `publicada-aguardando-liberacao`), com conteúdo quando a Entrega está aguardando, `concluida` ou tem alguma Fatia com `liberacao` na leitura. Três abas: **Fatias** (tabela paginada: Liberar, Fatia, Projetos e situação, flags por Ambiente, Ações), **Notas de entrega** (componente da E5, em leitura) e **Ordem** (API → front e o que acontece com as não marcadas). As ações ficam embaixo, à direita: "Excluir Fatias não liberadas", "Selecionar todas", "Liberar selecionadas". O acompanhamento dos flags de produção fica na aba **Flags em produção** do painel do PRD.
- **Caixa por Fatia:** só Fatia com flag e `liberacao.estado = aguardando` é marcável. Fatia sem flag aparece "liberada sem flag" e travada. Fatia `api + frontend` com um dos Fluxos ainda fora de produção fica desativada com o motivo ("espera os dois Fluxos em produção"). **Selecionar todas** (o "Liberar os dois Fluxos" do protótipo) apenas marca todas as marcáveis; a ordem API → front é da API.
- **Liberar selecionadas:** gaveta de confirmação que lista o que será ligado e em que ordem; com `permissoes.podeLiberar`. **Lista vazia é permitida** ("Concluir sem liberar nada"), com texto próprio e confirmação. Autoaprovação do MOR (quem abriu o Fluxo) pede **motivo** na gaveta, como na E3.
- **Estado do flag por Ambiente**, por Fatia: `qa` e `hml` ("ligado: Fatia selecionada neste Fluxo", derivado da Etapa concluída, sem campo novo) e `prd` (`flagsDeProducao`: `ligado`, `estado` `aplicado`/`aplicando`/`falhou`, `divergente`). Ícone e texto, nunca só cor.
- **Depois de liberar:** por Fatia o estado `liberando` (spinner), `liberada`, `falha-ao-liberar`. Em `falha-ao-liberar`: **Reexecutar** (`POST .../liberacao/reexecutar`) e **Desligar**. Em `liberada` (e em `falha-ao-liberar`): **Desligar** (gaveta com **motivo obrigatório**) e, com `divergente` ou `estado = falhou`, **Reaplicar**.
- **Excluir:** botão **desativado** na seção, com o motivo no `title` ("Excluir chega com o Cancelamento, fatia E6"). Nenhuma gaveta, nenhuma rota. A E6 liga o botão.

Decisões desta fatia (as ADRs e a spec 09 não as fecham):
- **A tela nunca decide papel nem trava.** Botão sem `podeLiberar`/`podeDesligar`/`podeReaplicar` fica desativado com o motivo no `title`. A trava de dependência é só da API: `409 flag.dependencia-nao-liberada` e `flag.dependente-ligada` aparecem como a mensagem dela, dentro da gaveta, sem o front repetir a regra. As caixas só se apoiam em `liberacao.estado`, `semFlag` e no estado dos Fluxos da própria Fatia.
- **Permissões vêm por Fluxo** (`PermissoesDoFluxo`). Como Liberar é da Entrega, a tela habilita Liberar quando algum Fluxo vivo traz `podeLiberar`; Desligar/Reaplicar usam o `podeDesligar`/`podeReaplicar` do Fluxo que traz a Fatia.
- **Aplicação da rota de flag:** `Desligar` e `Reaplicar` recebem o `aplicacaoId` (`entrega.aplicacao.id`) e o código da Fatia.
- **Notas:** reaproveita `est-notas-de-entrega` em modo leitura (`podeEditar` falso, sem Gerar/Regenerar) dentro da seção. O contrato de Notas não traz o campo "travada" (a API recusa a edição com `409 nota.travada`); a tela não mostra selo de travada e a pendência fica registrada na `esteira-api`.
- **Alertas de smoke e ZAP** do `liberacao` (E7, critério 11) ainda não saem na leitura da Entrega: a tela mostra só o estado da Fatia e registra a pendência na `esteira-api` ("expor alerta de smoke/ZAP da Liberação").
- **Links do GitLab por Fatia** (issue, MR, commit, do protótipo) ficam de fora: a leitura da Entrega não os traz. Entra quando a API os expuser.

Fica de **fora** (e em qual fatia entra):
- **Excluir** funcional (reverter ou absorver, motivo, issue de limpeza): **E6** (botão aqui só desativado).
- **Aguardando liberação** (menu do Painel de Fatias, liberar depois sem smoke nem ZAP): **E7b**.
- Painel de divergências e aba de Limpeza pendente: **E8b**; e-mail de Fatia pronta para liberar: **E3b**.
- Publicar as Notas na GitLab Release: fatia futura (ver spec 09).

## Dados
N/A.

## Backend
N/A. Pendências para a `esteira-api` registradas por esta fatia (não bloqueiam): `travada` na leitura das Notas; alerta de smoke/ZAP da Liberação na leitura; links do GitLab por Fatia na leitura da Entrega.

## Frontend
Em `features/entregas`, camadas do `padrao-frontend.md`.

- **Tipos** (`entregas.tipos.ts`): aliases do contrato regenerado; `EstadoDaEntrega` ganha `publicada-aguardando-liberacao`/`concluida`, `vezDe` ganha `aprovador-de-negocio`; `LiberacaoDaFatia`, `FlagDeProducao`, `PermissoesDoFluxo` com os três novos booleanos.
- **API** (`entregas-api.service.ts` e um `liberacao-api.service.ts` para as rotas de flag): `liberar(entregaId, fatias, motivo?)` → `POST /api/v1/entregas/{id}/liberacao`; `reexecutarLiberacao(entregaId, codigoFatia)`; `desligarFlag(aplicacaoId, codigoFatia, motivo)` e `reaplicarFlag(aplicacaoId, codigoFatia)` → `.../aplicacoes/{id}/fatias/{codigo}/flag/{desligar|reaplicar}`. Normaliza `liberacao` e `flagsDeProducao` ausentes para `null`/`[]`, como já faz com os demais.
- **Domínio** (`liberacao-da-entrega.service.ts`, no molde de `orquestracao-da-entrega.service.ts`): seleção de Fatias (signal), `liberar`, `reexecutar`, `desligar`, `reaplicar` com estado de envio, erro por `code` (`liberacao.entrega-nao-publicada`, `liberacao.ja-decidida`, `liberacao.fatia-invalida`, `liberacao.fluxos-incompletos`, `flag.dependencia-nao-liberada`, `flag.dependente-ligada`, `flag.em-aplicacao`, `flag.nao-esta-ligada`, `liberacao.reexecucao-invalida`) e recarga da Entrega ao sucesso (`202`). `entregas.apresentacao.ts` ganha a derivação do estado por Ambiente (`qa`, `hml` pelo Fluxo; `prd` por `flagsDeProducao`) e o texto do estado.
- **`liberacao-secao.component`** (dumb): Notas, lista de Fatias com caixa, ordem API → front, **Selecionar todas**, **Liberar selecionadas** (e "Concluir sem liberar nada" quando nenhuma marcada), **Excluir** desativado, estado do flag por Ambiente por Fatia, estado da Liberação por Fatia; `aria-live="polite"` só na troca de estado.
- **`liberar-gaveta.component`** (dumb, molde da gaveta do Atalho): lista as Fatias na ordem, campo de motivo só quando `autoaprovacao` se aplica (o Fluxo foi aberto por quem decide e quem decide é o MOR), confirmar/cancelar, foco preso e Esc fecha, erro da API dentro da gaveta. Variante "concluir sem liberar nada".
- **`desligar-gaveta.component`** (dumb): Fatia, motivo obrigatório (contador e limite do contrato), confirmar/cancelar, mesmas regras de foco. **Reaplicar** e **Reexecutar** usam confirmação simples.
- **`entrega.page`**: monta a seção abaixo das faixas quando a flag e os dados existem; cabeçalho mostra o estado `publicada-aguardando-liberacao` e a vez do Aprovador de negócio, e `concluida`; a ordem do estado mais urgente segue a ADR-0023.
- **Tempo real:** nenhuma mudança; `entrega.atualizada` já recarrega (a Liberação em andamento chega por ele, sem fechar a gaveta aberta).
- **Flag:** `Features:E7c` em `public/features.json` (chave nova, ligada por padrão, ADR-0026); desligado = seção e estado do flag invisíveis, tela idêntica à da E5.
- **Texto de pessoa/pipeline** (`decididaPor`, motivo, nome de Fatia e de Projeto) entra só por interpolação (escape).
- **Acessibilidade e responsividade:** de 2560 a 320 px, foco visível, caixa com rótulo "Liberar <código>", botão desativado com `title` e `aria-describedby`, axe sem violação.
- **Preview:** cenários novos na sessão e nos dados falsos tipados pelo contrato: Publicada aguardando Liberação (Aprovador de negócio, com 2 Fatias marcáveis, 1 sem flag, 1 `api + frontend` com um Fluxo fora de produção), o mesmo sem permissão, Liberando, Liberada (com `divergente`), `falha-ao-liberar` e Concluída.

## Infra
N/A. Só a chave `Features:E7c` em `features.json`.

## Critérios (EARS)
1. Enquanto `Features:E7c` está desligado, a tela da Entrega não deve mostrar a seção Liberação, o estado do flag, Liberar, Desligar nem Reaplicar, e deve se comportar como na E5.
2. Quando a Entrega está `publicada-aguardando-liberacao`, o cabeçalho deve mostrar esse estado e a vez do Aprovador de negócio, e a seção Liberação deve listar as Fatias com a ordem API → front; no estado `concluida` deve mostrar "Concluída".
3. Quando a seção abre, deve mostrar as Notas de entrega de cada Fluxo em leitura (sem editar, gerar nem regenerar).
4. Quando uma Fatia tem flag e `liberacao.estado = aguardando`, a caixa dela deve ser marcável; Fatia sem flag (`semFlag`) deve aparecer "liberada sem flag" e travada; Fatia `api + frontend` com um dos Fluxos fora de produção deve ficar desativada com o motivo no `title`.
5. Quando a pessoa aciona **Selecionar todas**, a tela deve marcar só as Fatias marcáveis, sem decidir a ordem de ligação.
6. Quando `podeLiberar` é verdadeiro e há Fatias marcadas, **Liberar selecionadas** deve abrir a gaveta com a lista na ordem API → front; ao confirmar deve chamar `POST .../liberacao` uma vez com os códigos marcados, recarregar a Entrega e fechar. Sem `podeLiberar`, o botão deve ficar desativado com o motivo no `title`.
7. Quando nenhuma Fatia está marcada, a ação deve ser "Concluir sem liberar nada", com texto que diz que todas ficam Aguardando liberação, e ao confirmar deve enviar lista vazia uma vez.
8. Quando a decisão é do MOR e ele abriu o Fluxo, a gaveta deve exigir motivo (confirmar desativado sem ele) e enviá-lo; nos demais casos não deve pedir motivo.
9. Se a API recusa (`liberacao.ja-decidida`, `liberacao.entrega-nao-publicada`, `liberacao.fatia-invalida`, `liberacao.fluxos-incompletos`, `flag.dependencia-nao-liberada`, `403`, `409`), a gaveta deve continuar aberta com a mensagem da API, sem recarregar como sucesso e sem o front repetir a regra.
10. Quando uma Fatia tem `liberacao`, a tela deve mostrar o estado dela (`aguardando`, `liberando`, `liberada`, `falha-ao-liberar`) em ícone e texto, e o `decididaPor` e a autoaprovação quando houver.
11. Quando uma Fatia está `falha-ao-liberar` e a pessoa tem permissão, a tela deve mostrar **Reexecutar** (uma chamada, recarga ao sucesso) e **Desligar**; em outro estado o **Reexecutar** não deve existir.
12. Quando uma Fatia está `liberada` ou `falha-ao-liberar` e `podeDesligar` é verdadeiro, **Desligar** deve abrir a gaveta com motivo obrigatório e, ao confirmar, chamar a rota da Aplicação uma vez e recarregar; `flag.dependente-ligada` e `flag.nao-esta-ligada` devem aparecer dentro da gaveta.
13. Quando o flag de produção da Fatia está `divergente` ou `estado = falhou` e `podeReaplicar` é verdadeiro, a tela deve mostrar o aviso de divergência e **Reaplicar**; `flag.em-aplicacao` deve aparecer como a mensagem da API; o botão não deve corrigir nada além de chamar a rota.
14. Quando a Fatia é listada, a tela deve mostrar o estado do flag em `qa`, `hml` e `prd`: `qa` e `hml` ligados quando a Fatia está selecionada no Fluxo e a Etapa concluiu; `prd` por `ligado` e `estado` (`aplicado`, `aplicando`, `falhou`) de `flagsDeProducao`, em ícone e texto.
15. Enquanto o Excluir não existe na API, a seção deve mostrar o botão **Excluir** desativado com o motivo no `title`, sem gaveta e sem chamada de rede.
16. Quando chega `entrega.atualizada` do `entregaId` em tela, a página deve refletir a Liberação em andamento, o fim dela e a divergência sem fechar a gaveta aberta (reaproveita a recarga única da E1b).
17. A tela deve escapar `decididaPor`, motivo, nome de Fatia e de Projeto, e nunca decidir papel nem trava de dependência: a visibilidade e o habilitar dos botões vêm só de `Features:E7c`, de `permissoes` e de `liberacao`.
18. Se a API omite os campos da E7 (`Features:E7` desligada), a tela deve mostrar a Entrega como na E5, sem erro.

## Testes
Marca `E7c` em todos (`[E7c]` no Vitest, `@E7c` no Playwright; formato em `docs/agents/orchestration.md`, "Marca da fatia nos testes").
- **API services** (Vitest): normalização dos campos ausentes (18); URL e corpo de `liberar` (lista cheia e vazia, motivo), `reexecutarLiberacao`, `desligarFlag`, `reaplicarFlag` (6, 7, 8, 11–13).
- **Domínio:** seleção, envio único, recarga ao sucesso, erro por `code` sem fechar (5–9, 11–13); derivação do estado por Ambiente (14).
- **Componentes:** seção por estado — marcável, sem flag, `api + frontend` incompleta, sem permissão, estados da Fatia, Excluir desativado (1–5, 10, 14, 15, 17); gaveta Liberar: lista, vazia, motivo do MOR, foco, Esc, erro (6–9); gaveta Desligar: motivo obrigatório, erro (12); Reaplicar e Reexecutar (11, 13); escape de texto (17).
- **Página:** `entrega.page` com flag desligado, com cabeçalho `publicada-aguardando-liberacao`/`concluida` e com `entrega.atualizada` (1, 2, 16).
- **E2E + axe** (Playwright, preview estático, `/entregas/<id>`): um cenário por estado novo, Liberar ponta a ponta com API simulada (cheia e vazia), Desligar, Reaplicar, Reexecutar, sem violação de acessibilidade (2–15).
