# 07 — Tela do Fluxo orquestrado: Em fila, Substituir, Superado e Reexecutar

risco: baixo   <!-- só front; nenhuma regra de papel nova (tudo vem de `permissoes`), nenhum segredo, nenhuma dependência nova -->
base: workspace@f19434f · esteira-frontend@5807121 · 2026-12-11
flag: sim   <!-- `Features:E4c`: desligado, a tela se comporta como na E3 (sem fila, sem Superado, sem Substituir/Reexecutar). Os dados vêm da API só com `Features:E4` ligado -->
preview: features/entregas — rota `/entregas/<id de exemplo>`

> 30/12/2026: a imagem é construída uma vez por commit. A opção "Rodar o fluxo inteiro de novo" refaz os passos e os scans, nunca a imagem que já existe.

## Contexto necessário
- CONTEXT-MAP.md (Fluxo, Etapa, Ambiente, Destino, Deploy, Em fila, Superado, Ocupação)
- docs/adr/0021-esteira-autoridade-do-processo.md ("Vários Fluxos ao mesmo tempo, e ocupação"), 0023-etapas-do-fluxo.md ("Estados": Em fila, Superado, ordem do estado da Entrega), 0025-refinamentos-nomes-fatia-sem-flag-e-travas.md ("Entrega superada no qa"), 0019-feature-flags-e-liberacao.md, 0003-erros.md
- docs/agents/padrao-frontend.md (camadas, flag no front, permissão) · esteira-frontend/CLAUDE.md · esteira-frontend/DESIGN.md
- docs/design/prototipos/prototipo-entrega.html e README.md (cenários `fila` e `sup`; botão "Reexecutar deploy" da Etapa `falha`) · docs/design/principios.md
- specs/feature/entrega/06-orquestracao-do-fluxo.md (contrato: rotas, campos da leitura, `permissoes`; **fonte dos nomes dos campos**) · 02-tela-da-entrega.md e 05-aprovacoes-e-atalho.md (faixa, painel, gaveta do Atalho que esta fatia imita)
- esteira-frontend/docs/PENDENCIAS.md

## Ideia
A API da E4 já orquestra e devolve os dados (`estado` do Fluxo, `posicaoNaFila`, `ocupadoPor`, `superadoPor`, `deploys[]` por Etapa, `permissoes.podeSubstituir`/`podeReexecutar`, `flagLigadoNoQaAteOProximoDeploy`). Esta fatia só os **mostra e aciona** na tela da Entrega:

- **Em fila:** a faixa do Fluxo diz em que Ambiente espera, a posição e **quem ocupa** (`ocupadoPor`). Na fila do `hml`, com `podeSubstituir`, aparece **Substituir**: gaveta que mostra **quem será Superado**, pede **motivo obrigatório** e confirma. Na produção não há Substituir.
- **Superado:** a faixa do Fluxo mostra "Superado por <Fluxo/Entrega>", as Etapas pendentes ficam como canceladas, e cada Fatia cujo flag segue ligado no `qa` mostra o aviso "flag ainda ligado no qa até o próximo deploy" (`flagLigadoNoQaAteOProximoDeploy`). O estado da Entrega ganha **Superada** (todos os Fluxos Superados), com o texto de que as Fatias voltaram a Prontas para Entrega.
- **Reexecutar:** no painel de uma Etapa `falhou`, com `podeReexecutar`, o botão **Reexecutar** (confirmação simples) e, na mesma gaveta, a opção "Rodar o fluxo inteiro de novo" (`reconstruir: true`). Sem a opção marcada, a API decide sozinha entre reaproveitar e reconstruir; a tela só mostra o que ela devolveu.
- **Deploy por Destino:** o painel da Etapa lista os Deploys (Destino, estado: executando, concluído, falhou, cancelado), só leitura.

Decisões desta fatia (as ADRs e a spec 06 não as fecham):
- **A tela nunca decide papel.** Botão sem `podeSubstituir`/`podeReexecutar` fica desativado com o motivo no `title`, como na E3. A opção "Rodar o fluxo inteiro de novo" exige Aprovador técnico ou MOR e a API não devolve uma permissão própria dela: a opção aparece sempre que Reexecutar está habilitado e um `403` vira a mensagem da API no toast, sem repetir a regra no front. Pendência de API registrada: expor `podeReexecutarReconstruindo`.
- **Ambiente da fila:** `ambienteDaFila` é derivado na tela da primeira Etapa `hml`/`prd` ainda `nao-iniciado` com a anterior `concluido` (e `qa` `concluido` para o `hml`); se a API passar a devolver o Ambiente, vale o campo dela.
- **Reexecutar por Destino não existe:** a rota é por Etapa; o Deploy por Destino é só leitura.

Fica de **fora**: Rollback, Cancelamento e "Em rollback" (E6); Liberação e job `flag` (E7); versão `X.Y.Z` (E4b); e-mail de Fluxo parado (E3b); painel de indicadores (X2).

## Dados
N/A.

## Backend
N/A. Pré-requisito: `esteira-api` com a E4 mergeada na `main` (MR !24, feito). `npm run generate:api-types` com a API rodando **antes** do primeiro ticket: o `esteira-api.d.ts` atual ainda não traz os campos novos. Campo que a spec 06 cita e o contrato gerado não tem → pare e registre pendência na `esteira-api`; nunca declare tipo à mão.

## Frontend
Em `features/entregas`, camadas do `padrao-frontend.md`.

- **Tipos** (`entregas.tipos.ts`): aliases do contrato regenerado; `EstadoDoFluxo` ganha `em-fila`/`superado`, `EstadoDaEntrega` ganha `superada`, `EstadoDaEtapa` o que a API devolver para cancelada.
- **API** (`entregas-api.service.ts`): `substituir(entregaId, fluxoId, motivo)` → `POST …/fluxos/{fluxoId}/substituir`; `reexecutar(entregaId, fluxoId, etapa, reconstruir)` → `POST …/etapas/{etapa}/reexecutar`. Normaliza campo ausente (`posicaoNaFila`, `ocupadoPor`, `superadoPor`, `deploys`, `flagLigadoNoQaAteOProximoDeploy`) para `null`/`[]`/`false`, como já faz com os demais.
- **Domínio** (`entregas.service.ts` e o serviço de comando seguinte ao padrão de `aprovacoes-da-entrega.service.ts`): `substituir` e `reexecutar` com estado de envio, erro por `code` (`fluxo.nao-esta-na-fila`, `etapa.reexecucao-invalida`) e recarga da Entrega ao sucesso.
- **`fluxo-faixa`**: distintivo do estado do Fluxo (ícone + texto, nunca só cor): "Em fila no HML · posição N · ocupado por …"; "Superado por …"; botão **Substituir** só com `Features:E4c`, Fluxo `em-fila` no `hml` e `podeSubstituir` (desativado com `title` se o Fluxo está na fila mas a permissão é falsa). Etapas de Fluxo Superado em tom neutro "Cancelada/Superada". Lista de Fatias do Fluxo mostra o aviso do flag.
- **`substituir-gaveta.component`** (dumb, no molde da gaveta do Atalho): título, o Fluxo que será Superado (`ocupadoPor`), motivo obrigatório (contador, limite do contrato), confirmar/cancelar, foco preso e Esc fecha; erro da API dentro da gaveta.
- **`etapa-painel`**: lista **Deploys por Destino**; botão **Reexecutar** na Etapa `falhou` com `podeReexecutar`; gaveta/diálogo de confirmação com a opção "Rodar o fluxo inteiro de novo" e a explicação de quando a API reaproveita ou reconstrói.
- **Cabeçalho da página**: estado da Entrega `superada` com texto "Entrega superada: um Artefato mais novo tomou o QA; as Fatias voltaram a Prontas para Entrega" (prototipo cenário `sup`); a ordem do estado mais urgente segue a ADR-0023.
- **Tempo real:** nenhuma mudança; `entrega.atualizada` já recarrega (fila, Superado e Deploy chegam por ele).
- **Flag:** `Features:E4c` em `public/features.json` e leitura pelo mesmo mecanismo da E3; desligado = tudo acima invisível e a tela idêntica à da E3.
- **Texto de pessoa/pipeline** (`ocupadoPor`, `superadoPor`, motivo, nome de Destino) entra só por interpolação (escape).
- **Acessibilidade e responsividade:** de 2560 a 320 px, foco visível, `aria-live="polite"` só na troca de estado da fila, leitor de tela lê "Em fila no HML, posição 2", axe sem violação.
- **Preview:** cenários novos na sessão e nos dados falsos tipados pelo contrato: Em fila no HML (posição 2, `podeSubstituir`), Em fila na produção (sem Substituir), Fluxo Superado com flag ligado no qa, Entrega Superada, Etapa `falhou` com Deploys por Destino (um `falhou`) e `podeReexecutar`, e o mesmo sem permissão.

## Infra
N/A. Só a chave `Features:E4c` em `features.json` (ligada por padrão, ADR-0026).

## Critérios (EARS)
1. Enquanto `Features:E4c` está desligado, a tela da Entrega não deve mostrar fila, Superado, Substituir, Reexecutar nem Deploys por Destino, e deve se comportar como na E3.
2. Quando um Fluxo está `em-fila`, a faixa deve mostrar, em ícone e texto, o Ambiente em que espera, a `posicaoNaFila` e quem ocupa (`ocupadoPor`).
3. Quando o Fluxo está `em-fila` no `hml` e `podeSubstituir` é verdadeiro, a faixa deve mostrar **Substituir**; sem a permissão o botão deve ficar desativado com o motivo no `title`; na fila da produção o botão não deve existir.
4. Quando a pessoa abre Substituir, a gaveta deve mostrar o Fluxo que será Superado e exigir motivo não vazio (confirmar desativado sem ele); ao confirmar deve chamar a rota uma vez, recarregar a Entrega e fechar.
5. Se a API recusa Substituir (`fluxo.nao-esta-na-fila`, `403`), a gaveta deve continuar aberta com a mensagem da API e sem recarregar como sucesso.
6. Quando um Fluxo está `superado`, a faixa deve mostrar "Superado por …" (`superadoPor`), suas Etapas não concluídas como canceladas e nenhum botão de ação.
7. Quando uma Fatia de Fluxo Superado traz `flagLigadoNoQaAteOProximoDeploy`, a tela deve avisar que o flag segue ligado no `qa` até o próximo deploy; sem o campo, nenhum aviso.
8. Quando o estado da Entrega é `superada`, o cabeçalho deve mostrar "Superada", o texto de que as Fatias voltaram a Prontas para Entrega e nenhum botão de ação.
9. Quando uma Etapa está `falhou` e `podeReexecutar` é verdadeiro, o painel deve mostrar **Reexecutar**; sem a permissão, desativado com o `title`; em outro estado da Etapa, o botão não deve existir.
10. Quando a pessoa confirma Reexecutar, a tela deve chamar a rota uma vez com `reconstruir` igual ao da caixa "Rodar o fluxo inteiro de novo" (padrão falso), recarregar a Entrega e fechar; se a API devolve `403` ou `etapa.reexecucao-invalida`, mostrar a mensagem dela, sem repetir a regra de papel.
11. Quando a Etapa tem `deploys[]`, o painel deve listar cada Destino com o estado (executando, concluído, falhou, cancelado) em ícone e texto, sem botão de ação por Destino.
12. Quando chega `entrega.atualizada` do `entregaId` em tela, a página deve refletir fila, Superado e Deploys sem fechar o painel aberto (reaproveita a recarga única da E1b).
13. A tela deve escapar `ocupadoPor`, `superadoPor`, motivo e nome de Destino, e nunca decidir papel: a visibilidade e o habilitar dos botões vêm só de `Features:E4c` e de `permissoes`.
14. Se a API omite os campos novos (E4 desligada), a tela deve mostrar a Entrega como na E3, sem erro.

## Testes
Marca `E4c` em todos (`[E4c]` no Vitest, `@E4c` no Playwright; formato em `docs/agents/orchestration.md`, "Marca da fatia nos testes").
- **API service** (Vitest): normalização dos campos ausentes (14); URL e corpo de `substituir` e `reexecutar` (4, 10).
- **Domínio:** envio único, recarga ao sucesso, erro por `code` sem fechar (4, 5, 10).
- **Componentes:** `fluxo-faixa` por estado — fila `hml` com e sem permissão, fila produção sem botão, Superado, flag ligado (1, 2, 3, 6, 7, 13); gaveta Substituir: motivo obrigatório, foco, Esc, erro (4, 5); `etapa-painel`: Reexecutar por estado/permissão, caixa de reconstruir, Deploys (9, 10, 11); cabeçalho `superada` (8); escape de texto (13).
- **Página:** `entregas.rota`/página com flag desligado e com `entrega.atualizada` (1, 12).
- **E2E + axe** (Playwright, preview estático, `/entregas/<id>`): um cenário por estado novo, Substituir ponta a ponta com API simulada, Reexecutar, sem violação de acessibilidade (2–11).
