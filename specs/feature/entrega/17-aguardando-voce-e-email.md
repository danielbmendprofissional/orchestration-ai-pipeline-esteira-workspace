# 17 — Aguardando você e e-mail

risco: alto   <!-- dependência nova (cliente SMTP), migração de banco, envio de e-mail com link para decisão, leitura de papéis de todas as Aplicações da pessoa -->
base: workspace@64274e4 · esteira-api@54d5aea · esteira-frontend@3198409 · 2026-12-22
flag: sim   <!-- `Features:E3b`: desligado, a rota, o item de menu, o contador, o job e os endpoints não existem. Só vale com `Features:E3`, `E3c` e `P1` -->
preview: features/aguardando — rota `/aguardando` (e `/aguardando#item=<id>` para a folha de decisão)

## Contexto necessário
- CONTEXT-MAP.md (Entrega, Fluxo, Fatia, Exceção, Hotfix, Atalho, Papéis, Liberação)
- docs/adr/0023-etapas-do-fluxo.md (papéis, autoaprovação) · 0027-hotfix-pedido-e-origem-da-correcao.md · 0025 (lembrete de 30 dias) · 0010 · 0011 · 0003-erros.md · 0014-identificadores.md
- docs/mudancas-infra.md (item 1, E-mail SMTP) · docs/agents/infra-local.md · docs/agents/padrao-api.md ("Feature flags") · padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/DESIGN.md
- specs/feature/entrega/05-aprovacoes-e-atalho.md · 04-excecoes.md · 14-limpeza-pendente-e-lembrete.md · 16-hotfix.md · painel/02-review-e-aprovacao.md
- docs/design/prototipos/prototipo-aguardando.html (e o README dos protótipos: "Celular" e "Aguardando você") · prototipo-entrega.html · prototipo-excecoes.html
- esteira-api/docs/PENDENCIAS.md (linha "Notificação por e-mail") · esteira-frontend/docs/PENDENCIAS.md

## Ideia
Cada pessoa vê, numa tela só, o que depende dela e recebe por e-mail o aviso de cada decisão nova. A tela **Aguardando você** lista, só das Aplicações em que a pessoa tem papel (o MOR vê todas), três seções: **Decisões**, **Para corrigir** e **Para acompanhar**. O e-mail traz o link `/aguardando#item=<id>`: abre a folha de decisão já logada, com a evidência na frente. **O e-mail nunca aprova.** A decisão é sempre tomada na tela e registrada com o nome de quem decidiu.

Decisões desta fatia:
- **A caixa é calculada na leitura**, sem tabela de itens: a API consulta Entregas, Exceções, Fatias e hotfixes e filtra pelas permissões da pessoa (as mesmas que a tela da Entrega já usa). Nunca fica desatualizada em relação ao estado.
- **O e-mail sai de um job periódico** (padrão do `LembreteDeLimpezaService`), que calcula os itens de decisão de cada pessoa e envia **um e-mail por item novo**. Uma tabela de envios (pessoa + item) impede repetir. Cobre também o hotfix pronto, que só existe no GitLab.
- **E-mail só para Decisões** (Aprovar QA, Aprovar HML, Confirmar produção, Liberar Fatias, Aprovar Fatia (MR), Aprovar Exceção e **Hotfix pronto para abrir a Entrega**). **Para corrigir** e **Para acompanhar** aparecem só na caixa.
- **Quem pediu ou abriu não recebe item de decisão da própria coisa**, salvo o MOR (vira autoaprovação, com motivo, como na E3). O item mostra o aviso.
- **Dois itens de uma mesma Entrega e etapa não se repetem:** o id do item é estável (`<tipo>:<id do agregado>[:<etapa>]`), então o e-mail do mesmo item não sai duas vezes, mesmo se o estado oscilar.
- **Sem e-mail da pessoa** (nunca logou, ou o IdP não mandou): o item aparece na caixa e nada é enviado; o job registra o motivo e segue.

Fica de **fora**: e-mail das seções Para corrigir e Para acompanhar; "Notas prontas" por e-mail (E5/fatia de notificações futura); "MRs mergeadas sem Fatia" (item 9 do template); resumo diário ou agrupamento de e-mails; notificação por Slack, push ou sino com histórico (o sino do topo só mostra o contador desta caixa); preferências de notificação por pessoa; escolha do provedor SMTP real (decisão de custo do humano); o serviço SMTP na infra (pedido ao agent `local-environment-config`, ver Infra).

## Dados
Migração `expand`:
- **Envio de aviso** (tabela nova): pessoa (`sub`), id do item, tipo, Aplicação, enviado em, resultado (`enviado` | `sem-email` | `falhou`) e tentativas. Único por pessoa + id do item. Não guarda corpo nem endereço.

## Backend
- **Contrato de leitura:** `GET /api/v1/aguardando` (paginado, ADR-0002; filtro `aplicacao`) devolve itens `{ id, secao, tipo, titulo, referencia, contexto, evidencias[], aplicacao, papel, haMinutos, link, aviso? , acoes }`. `GET /api/v1/aguardando/contagem` devolve só `{ total, decisoes }` para o contador do menu. Flag `Features:E3b` (ausente = 404 sem corpo), exigindo `E3`, `E3c` e `P1`.
- **Montagem dos itens** (`Application/Aguardando`): uma consulta por tipo, cada uma usando as permissões já existentes (`PermissoesDoFluxo`, `AcessoAplicacao`, `DecidirFatia`, `DecidirExcecao`, `AbrirEntrega`), sem duplicar a regra:
  - Decisões: QA e HML aguardando aprovação (AprovadorTecnico), produção aguardando confirmação (Publicador), Fatias aguardando liberação (AprovadorNegocio), MR de Fatia em revisão (AprovadorTecnico), Exceção pendente (AprovadorTecnico), hotfix `pronto-para-entrega` sem Entrega (quem pode `AbrirEntrega`). O MOR vê todos.
  - Para corrigir: gate bloqueou a Entrega que a pessoa abriu; Fatia reprovada que a pessoa abriu.
  - Para acompanhar: Exceção que a pessoa pediu e vence em até 7 dias, ou já venceu; Fatia aguardando liberação há mais do prazo da Aplicação (só lembrete, nunca bloqueia); pedido da própria pessoa aguardando outra.
  - Ordem: seção, depois mais antigo primeiro.
- **Hotfix pronto** usa a mesma leitura da E3c (`ListarHotfixes`), com cache curto por Aplicação para não chamar o GitLab a cada pessoa. Falha do GitLab: o item de hotfix some da resposta, sem erro, e o resto da caixa vem.
- **Job `AvisoPorEmailService`** (`Esteira.Messaging`, no padrão do `LembreteDeLimpezaService`): a cada `Aviso:IntervaloMinutos` (padrão 5), com `Features:E3b` ligado, monta as Decisões de cada pessoa com papel e e-mail conhecido, grava o envio **antes** de enviar (linha única) e envia pelo `IEnviadorDeEmail`. Falha de envio marca `falhou` e tenta de novo em até 3 passadas; depois desiste. Engole exceções por passada, como o job de limpeza.
- **`IEnviadorDeEmail`** (porta em `Application`, implementação em `Esteira.Infra`): cliente SMTP lendo só as chaves do contrato `Smtp:Host`, `Smtp:Port`, `Smtp:Usuario`, `Smtp:Senha`, `Smtp:Remetente`, `Smtp:UsarTls`. Nunca senha em `appsettings*.json`. Sem `Smtp:Host`, o envio é recusado e o job registra o motivo uma vez por passada, sem derrubar o serviço.
- **E-mail:** assunto `[Esteira] <título do item> · <referência>`; corpo em texto e HTML com título, contexto, evidências, papel pedido e **um único link** `<Esteira:UrlPublica>/aguardando#item=<id>`. Sem botão que decida, sem token de ação no link, sem anexo. Todo valor vindo do GitLab ou digitado (motivo, título de issue) é escapado no HTML e entra só como texto.
- **Auditoria:** o envio não é auditado (não altera dado do cadastro); a decisão tomada pela tela segue auditada pelas fatias de origem.
- **Concorrência:** o job pode rodar em mais de uma réplica. Caminhos de escrita: gravação do envio de aviso. Duas passadas simultâneas para o mesmo item e pessoa disputam o índice único; uma grava e envia, a outra recebe a violação e pula, nunca 500 e nunca dois e-mails.

## Frontend
- **Rota `/aguardando`** (`features/aguardando`), item de menu "Aguardando você" com o contador (decisões) vindo de `/aguardando/contagem`, atualizado pelo SSE já existente (`EntregaAtualizada`, `FatiasMudaram`) e por consulta a cada 60 s quando o SSE cai. Gate por `featureGuard` com `data.feature` `E3b`.
- **Tela** como `prototipo-aguardando.html`: resumo ("2 decisões · 1 para corrigir"), seletor de Aplicação (some com menos de 2), seções Decisões, Para corrigir e Para acompanhar, estado vazio "Nada esperando por você". Cada linha mostra título, referência, contexto, evidências, papel e há quanto tempo.
- **Decisão:** no computador, o item leva à tela da Entrega, da Fatia ou da Exceção. Abaixo de 760 px, ou pelo link do e-mail (`#item=<id>`), abre a **folha de decisão** com a evidência na frente e botões grandes (Reprovar à esquerda, ação à direita). Os botões chamam as ações que já existem (aprovar, reprovar, confirmar, liberar, decidir Exceção); a folha não tem regra própria. Autoaprovação do MOR mostra o aviso e o motivo obrigatório, como na E3. Item que sumiu enquanto a folha estava aberta mostra "Esta decisão já foi tomada" e volta à lista.
- **Hotfix pronto** abre a Abertura da Entrega de hotfix da E3c, com o pedido já escolhido.
- **Sem sino novo:** o cabeçalho passa a mostrar o contador no item de menu; o comentário "Sem sino" do cabeçalho some.
- **Preview:** sessão falsa e dados falsos da tela, tipados pelo OpenAPI gerado; cenários dos itens do protótipo.
- Acessibilidade: seções com `h2`, contador anunciado, folha como `dialog` modal com foco preso e `Esc` para fechar; status nunca só por cor.

## Infra
- **Pedido ao agent `ai-ops/agents/infra/local-environment-config`** (`docs/mudancas-infra.md`, item 1): Mailpit em dev e as chaves `Smtp:*` no contrato, com `Smtp:Senha` em user-secrets. Fora do código do projeto; nenhuma tarefa de infra roda dentro desta fatia. O relay real fica para quando o humano escolher o provedor.
- **Dependência nova:** biblioteca de cliente SMTP para .NET (proposta: MailKit), com versão fixada e passada pelo `dotnet list package --vulnerable`.
- **Chaves da aplicação** (sem segredo): `Esteira:UrlPublica`, `Aviso:IntervaloMinutos`, `Aviso:Tentativas`.

## Critérios (EARS)
1. Quando a pessoa abre `/aguardando`, a API deve devolver só os itens das Aplicações em que ela tem papel (o MOR, de todas), nas seções Decisões, Para corrigir e Para acompanhar, na ordem do mais antigo.
2. Quando uma Entrega aguarda aprovação de QA ou HML, a caixa deve mostrar a Decisão a quem tem papel AprovadorTecnico na Aplicação e ao MOR, e a nenhum outro.
3. Quando a produção aguarda confirmação, a caixa deve mostrar a Decisão a quem é Publicador e ao MOR.
4. Quando há Fatias aguardando liberação, a caixa deve mostrar "Liberar Fatias" a quem é AprovadorNegocio e ao MOR.
5. Quando há MR de Fatia em revisão ou Exceção pendente, a caixa deve mostrar a Decisão a quem é AprovadorTecnico e ao MOR.
6. Quando um pedido de hotfix está `pronto-para-entrega` e sem Entrega, a caixa deve mostrar "Hotfix pronto para abrir a Entrega" a quem pode abrir Entrega.
7. Enquanto a pessoa abriu a Entrega, pediu o hotfix ou pediu a Exceção, a caixa não deve mostrar essa Decisão a ela, salvo o MOR, cujo item leva o aviso de autoaprovação.
8. Quando o gate bloqueia uma Entrega que a pessoa abriu, ou reprova uma Fatia que ela abriu, a caixa deve mostrar o item em Para corrigir.
9. Quando uma Exceção que a pessoa pediu vence em até 7 dias ou já venceu, ou uma Fatia fica aguardando liberação além do prazo da Aplicação, a caixa deve mostrar o item em Para acompanhar, sem bloquear nada.
10. Quando o GitLab falha ao ler hotfixes, a API deve devolver o resto da caixa sem erro e sem o item de hotfix.
11. Quando surge uma Decisão nova para uma pessoa com e-mail conhecido, o job deve enviar um e-mail com o título, o contexto e um único link `/aguardando#item=<id>`, e gravar o envio.
12. Quando o e-mail já foi enviado para a mesma pessoa e o mesmo item, o job não deve enviar de novo, mesmo que o estado oscile.
13. Se duas passadas do job disputam o mesmo item e pessoa, a API deve enviar uma vez e a outra deve pular, nunca 500 e nunca dois e-mails (caminho de escrita: gravação do envio de aviso).
14. Se a pessoa não tem e-mail, o job deve registrar `sem-email` e a caixa deve continuar mostrando o item.
15. Se o envio falha, o job deve registrar `falhou` e tentar de novo em até 3 passadas, sem derrubar o serviço.
16. O e-mail não deve conter botão, token ou link que decida; abrir o link deve levar à folha de decisão e nada mudar até a pessoa agir logada.
17. Quando um valor vindo do GitLab ou digitado entra no e-mail, o corpo deve escapá-lo como texto.
18. Quando a pessoa decide pela folha, a ação deve ser a mesma da tela de origem, com as mesmas permissões e a decisão registrada com o nome dela; se o item já foi decidido, a folha deve mostrar "Esta decisão já foi tomada".
19. Enquanto `Features:E3b` está desligado, as rotas devem responder 404 sem corpo, o item de menu e o contador não devem existir e o job não deve rodar.
20. Se `Smtp:Host` não está configurado, o job deve registrar o motivo e a caixa deve continuar funcionando.

## Testes
Todo teste leva a marca `E3b`.
- **Unitário (API):** montagem de cada tipo de item e das três seções por papel e por MOR (critérios 1–10); regra de quem abriu/pediu e autoaprovação (7); escape do corpo do e-mail (17); montagem do assunto e do link (11, 16).
- **Integração (API, PostgreSQL real):** `GET /aguardando` e `/contagem` com Aplicações e papéis diferentes (1–9, 19); falha do GitLab simulada (10); job com `IEnviadorDeEmail` falso: envio, repetição, sem e-mail, falha com 3 tentativas, `Smtp:Host` ausente (11, 12, 14, 15, 20); **corrida** com duas passadas simultâneas e barreira (13); OpenAPI do contrato.
- **Front (Vitest):** tela, seções, estado vazio, seletor de Aplicação, contador no menu e atualização por SSE; folha de decisão no celular e por `#item=`; item já decidido (1, 16, 18, 19).
- **E2E + axe:** `/aguardando` e a folha de decisão com o preview; foco preso na folha, `Esc`, leitura do contador.
- **Manual (humano, depois do pedido de infra):** e-mail chega no Mailpit, o link abre a folha logada e nada é aprovado sem a ação na tela.
