# 12 — Abertura por seleção: escolher Fatias Prontas, nomear a Entrega, marcar o tipo da mudança por Fluxo e abrir

risco: alto   <!-- rota nova que abre Entrega e dispara o bot no qa (com E4); migração de banco (coluna `Nome` na Entrega); papel (Membro) em operação que aciona deploy; corrida entre duas aberturas com a mesma Fatia -->
base: workspace@12c9d48 · esteira-api@0491cb6 · esteira-frontend@4cd7e6f · 2026-12-19
flag: sim   <!-- `Features:E1a`: desligado, a rota de abertura e a de leitura da abertura respondem 404, a aba "Prontas" do Painel não mostra caixas nem "Abrir Entrega" e a rota `/entregas/abrir` não existe. Só abre Entrega de verdade com `Features:E4` ligado (sem ele a Entrega nasce e o bot não dispara, como no E1) -->
preview: features/entregas — rota `/entregas/abrir?fatias=V6,V7` (cenários do protótipo: normal, falta Fatia na main, dependência não publicada, main vermelha, limpeza pendente)

## Contexto necessário
- CONTEXT-MAP.md (Fatia, Pronta para Entrega, Entrega, Fluxo, Projeto, Aplicação, Papéis, Conferência de escopo)
- docs/adr/0022 (seleção declarativa, um Fluxo por Projeto), 0023 (tipo da mudança, versão prevista, dependência entre Projetos, papéis), 0025 (Fatia sem flag travada, limpeza pendente, main vermelha), 0021 (agente nunca abre; Projeto em rollback), 0024 (aba Prontas com caixa), 0027 (hotfix fica para a E3c), 0003-erros
- docs/design/prototipos/prototipo-abrir-entrega.html (**fonte visual**), DESIGN.md do frontend
- docs/agents/padrao-api.md (erros, permissões, flags, concorrência) · docs/agents/padrao-frontend.md · esteira-api/CLAUDE.md · esteira-frontend/CLAUDE.md
- specs/feature/entrega/01-entrega-e-fluxo.md (`AbrirEntregaCommand`, "Sem rota HTTP: quem chama é a E1a") · specs/feature/aplicacoes/01-cadastro-aplicacao.md (`DependenciaProjeto`) · o Painel de Fatias (P1: `FatiasController`, `LeitorDoMapa`, `FatiaDoPainelDto`)
- docs/contrato-leitura-esteira.md (formato da spec e do mapa que a API lê) · docs/mudancas-template.md (item 9, **fora desta fatia**)

## Ideia
Hoje uma Entrega só nasce por código (`AbrirEntregaCommand`, sem rota). A E1a dá a **tela e a rota de Abertura**: a pessoa (Membro) escolhe as Fatias **Prontas para Entrega** de **uma Aplicação**, dá um **nome** à Entrega, marca por Fluxo se a mudança **quebra compatibilidade** (minor por padrão, major por marcação), vê a **versão prevista**, a **Conferência de escopo** (o que vai junto sem ter sido escolhido) e abre. A API passa a ser a **fonte de verdade**: o cliente manda só os códigos das Fatias; a API confere existência, estado, Aplicação, flag, Projetos e travas.

Decisões desta fatia (as ADRs e o código não as fecham):
- **A rota recebe códigos, não `ComFlag`.** `POST /api/v1/aplicacoes/{id}/entregas` com `{ nome, fluxos: [{ projetoId, tipoMudanca, fatias: [codigo] }] }`. A API resolve cada Fatia pelo Painel (estado, `flag:` da spec, Repositórios → Projeto do cadastro) e monta o `AbrirEntregaCommand`. Código que o cliente informa para um Projeto que a Fatia não toca, ou que falta (Fatia `api + frontend` tem que vir nos dois Fluxos), é recusado.
- **Leitura da Abertura:** `GET /api/v1/aplicacoes/{id}/abertura` devolve Projetos (id, nome, `versaoEmProducao`, `dependeDe`), Fatias Prontas (código, título, Projetos que toca, `flag`, risco, `dependeDe`, `emEntrega`), `permissoes.podeAbrir`, e os avisos de Conferência de escopo. A versão prevista (`minor`/`major` → `X.Y.Z`) o front calcula a partir de `versaoEmProducao`; o número definitivo continua nascendo na produção (ADR-0023).
- **Painel ampliado, sem estado novo no enum.** `FatiaDoPainelDto` ganha `flag`, `dependeDe[]` (o `LeitorDoMapa` passa a ler a coluna "Depende de") e `entregaId?` (Fatia numa Entrega aberta, não cancelada nem superada). Fatia com `entregaId` não é selecionável e some da aba Prontas.
- **Dependência Fatia→Fatia (ADR-0023):** a Fatia selecionada depende de outra que **não está Pronta, em Entrega, nem feita** → **impede** abrir (`entrega.dependencia-ausente`, diz qual). Depende de outra que está Pronta, em outra Entrega ou na seleção, mas **sem versão publicada** → só avisa. Dependência entre **Projetos** (cadastro da A1): front antes da API na ordem; selecionar Fatia só de front que depende de API com Fatia ainda não publicada → aviso.
- **Limpeza pendente (ADR-0025):** Projeto com linha `<código>-L` no mapa de uma Fatia `flag: não`, ainda não `feito` → **bloqueia** Entrega nova que toque o Projeto (`entrega.projeto-com-limpeza-pendente`). Fatia com flag excluída: só aviso de dívida na Conferência (a Exclusão chega na E8; aqui só lê o mapa). O hotfix, que é da E3c, continua permitido lá.
- **Fatia sem flag** vem pré-selecionada e travada (sem X) na tela e é **obrigatória** na API: Fatia `flag: não` Pronta do Projeto que a seleção toca e fora da seleção → `entrega.fatia-sem-flag-obrigatoria`.
- **Nome da Entrega:** obrigatório, 1–80 caracteres, sem unicidade. Coluna `Nome` nova em `Entrega` (expand-only; Entregas antigas ficam com o nome nulo e a tela mostra o código). Entra no cabeçalho da leitura da Entrega.
- **Tipo Hotfix:** o radio aparece **desativado** com o motivo "Hotfix é aberto pela tela de Entregas, quando a MR chega à main (E3c)". Nada de hotfix nesta fatia.
- **Conferência de escopo:** blocos "Vão junto, com o flag desligado" (Fatias Prontas **não** selecionadas do mesmo Projeto) e "Limpezas pendentes do Projeto", ambos só avisam. **"MRs mergeadas sem Fatia" fica de fora**: depende do item 9 do template (ainda sem issue); o bloco não aparece até lá. A fatia pode ser mergeada antes dele.
- **Main vermelha e disparo do qa** continuam como no E1/E4 (`entrega.main-vermelha`, `entrega.projeto-com-fluxo-parado`): a tela mostra a mensagem da API sem estado intermediário.
- **Ordem com a E6:** a E1a vai à `main` **antes** da E6 (a E6.7 é a que ensina esta Abertura a desativar Projeto em rollback e Fatia a limpar e a enviar `comContract`). Este `AbrirEntregaCommand` e o da E6 se tocam: quem mergeia depois resolve o conflito.

Fica de **fora**: Hotfix (E3c); "MRs sem Fatia" (item 9 do template); Projeto em rollback, `entrega.fatia-a-limpar` e `comContract` na Abertura (E6.7); lista de Entregas (E1c); Excluir Fatia (E7b/E8); e-mail de abertura (E3b).

## Dados
- `Entrega.Nome` (varchar 80, **nulo** para as antigas). Migração **expand-only**.
- Nenhuma tabela nova. Vínculo Fatia↔Entrega já existe (`FatiaDaEntrega`); `entregaId` do Painel sai dele, só Entregas abertas (não canceladas, não superadas).
- Concorrência: duas aberturas com a mesma Fatia → só uma vence (ver critério 16).

## Backend
`esteira-api` (`Esteira.Application/Entregas`, `Esteira.Application/Fatias`, `Esteira.Api`):
- **Painel:** `FatiaDoPainelDto` + leitor: `flag`, `dependeDe[]`, `entregaId?`. `LeitorDoMapa` lê a coluna "Depende de" e as linhas `<código>-L`.
- **Leitura:** `ObterAberturaQuery` → `GET /api/v1/aplicacoes/{id}/abertura` (flag `E1a`, acesso à Aplicação como as outras leituras; sem acesso → 404).
- **Escrita:** `POST /api/v1/aplicacoes/{id}/entregas` (flag `E1a`) → serviço `IAberturaDeEntrega` que resolve as Fatias, aplica as travas e chama `AbrirEntregaCommand` (que ganha `Nome`). `201` + `Location: /api/v1/entregas/{id}`.
- Recusas: `entrega.sem-permissao` (403, só Membro ou MOR), `entrega.sem-fatias`, `entrega.nome-invalido` (422), `entrega.fatia-inexistente`, `entrega.fatia-nao-pronta`, `entrega.fatia-de-outra-aplicacao`, `entrega.fatia-em-entrega` (409), `entrega.fatia-sem-flag-obrigatoria`, `entrega.dependencia-ausente`, `entrega.projeto-com-limpeza-pendente`, `entrega.fatia-projeto-incompleto` + as do E1 já existentes.
- **Concorrência:** caminhos de escrita: abertura (reserva das Fatias na Entrega). Trava por bloqueio da linha da Aplicação ou índice único parcial sobre Fatia em Entrega aberta, o que o código atual permitir sem migração a mais; recusa com `entrega.fatia-em-entrega`.
- Configuração: `Features:E1a` ausente = desligado; `appsettings` e `docs/agents/infra-local.md` não mudam (flag não é segredo).

## Frontend
`features/entregas` (rota nova) e `features/fatias` (Painel); camadas do padrão:
- Rota `entregas/abrir` (flag `E1a`, perfil Membro+), `?fatias=V6,V7` pré-seleciona; sem o parâmetro, só as Fatias sem flag (travadas) e quaisquer outras que o usuário acrescentar.
- Página de Abertura conforme o protótipo: Aplicação (vem da seleção), **Nome**, Tipo (Normal; Hotfix desativado com motivo), tabela de Fatias (X para tirar; cadeado nas sem flag), **Fluxos e tipo da mudança** (checkbox "quebra a compatibilidade", versão prevista `minor/major → X.Y.Z`, ordem API → front), Resumo, **Conferência de escopo** (recolhida, só avisa) e botão **Abrir Entrega** desativado com `title` "Falta: …" enquanto faltar nome, Fatia ou houver bloqueio.
- Avisos que **bloqueiam** (dependência ausente, limpeza pendente, main vermelha) e que **só avisam** (dependência não publicada). Erro de domínio da API aparece como mensagem, sem estado intermediário.
- Painel: aba Prontas ganha caixa por linha (sem flag marcada e travada) e botão **Abrir Entrega** (só com `permissoes.podeAbrir`) que leva à rota com as Fatias.
- Menu: item "Abrir Entrega" só com a flag. Preview: `ng build --configuration preview` com os cenários do protótipo, dados tipados pelo OpenAPI.

## Infra
N/A. Nenhuma mudança no `template-ci`, no infra compartilhado nem em segredos. Parâmetro novo: `Features:E1a` (bool).

## Critérios (EARS)
1. Quando um Membro (ou MOR) pede `GET /aplicacoes/{id}/abertura` com `Features:E1a` ligada, a API deve devolver os Projetos com `versaoEmProducao` e `dependeDe`, as Fatias Prontas com `flag`, `dependeDe`, Projetos tocados e `emEntrega`, e `permissoes.podeAbrir`.
2. Se `Features:E1a` está desligada, a API deve responder `404` na leitura e na abertura, e a tela não deve mostrar caixas, botão, rota nem item de menu.
3. Quando o Painel lê o mapa, a API deve expor por Fatia `flag`, `dependeDe[]` (coluna "Depende de") e `entregaId` quando ela está numa Entrega aberta (não cancelada nem superada), e a aba Prontas não deve listar Fatia com `entregaId`.
4. Quando o Membro envia `POST /aplicacoes/{id}/entregas` com nome e Fluxos válidos, a API deve criar a Entrega com o `Nome`, um Fluxo por Projeto com o `tipoMudanca` informado e as Fatias resolvidas pelo servidor, e responder `201` com `Location`.
5. Se o usuário não é Membro nem MOR da Aplicação, a API deve recusar (`entrega.sem-permissao`, 403), e se não enxerga a Aplicação, `404`.
6. Se o nome é vazio ou passa de 80 caracteres, a API deve recusar com `entrega.nome-invalido` (422); se não há Fatia, `entrega.sem-fatias`.
7. Se um código de Fatia não existe, não está Pronta para Entrega ou é de outra Aplicação, a API deve recusar (`entrega.fatia-inexistente`, `entrega.fatia-nao-pronta`, `entrega.fatia-de-outra-aplicacao`) dizendo o código.
8. Se uma Fatia `api + frontend` não vem nos dois Fluxos, ou o cliente a põe num Projeto que ela não toca, a API deve recusar com `entrega.fatia-projeto-incompleto`.
9. Se existe Fatia `flag: não` Pronta de um Projeto que a seleção toca e ela não foi selecionada, a API deve recusar com `entrega.fatia-sem-flag-obrigatoria`; a tela deve trazê-la marcada e travada.
10. Se uma Fatia selecionada depende de outra que não está Pronta, em Entrega nem feita, a API deve recusar com `entrega.dependencia-ausente` dizendo qual; se depende de uma que está Pronta ou na seleção mas ainda não foi publicada, a leitura deve devolver um aviso e a abertura deve prosseguir.
11. Se o Projeto tem limpeza `<código>-L` de Fatia sem flag ainda não feita, a API deve recusar a abertura que o toque com `entrega.projeto-com-limpeza-pendente`; com limpeza de Fatia com flag, só deve avisar na Conferência.
12. Se uma Fatia já está numa Entrega aberta, a API deve recusar com `entrega.fatia-em-entrega` (409) e a tela não deve deixar selecioná-la.
13. Quando a tela de Abertura carrega com as Fatias, deve mostrar o nome da Entrega, a tabela de Fatias (sem flag com cadeado, sem X), um Fluxo por Projeto com o checkbox de compatibilidade e a versão prevista (`minor`/`major` sobre `versaoEmProducao`), a ordem API → front e o Resumo.
14. Enquanto faltar nome ou Fatia, ou houver bloqueio (dependência ausente, limpeza pendente, main vermelha, Fatia em Entrega), o botão Abrir Entrega deve ficar desativado com `title` "Falta: …"; avisos que não bloqueiam não desativam.
15. Quando a Conferência de escopo é aberta, a tela deve mostrar "Vão junto, com o flag desligado" (Prontas do mesmo Projeto não selecionadas) e "Limpezas pendentes" só como avisos; o bloco "MRs sem Fatia" não deve aparecer; o radio Hotfix deve estar desativado com o motivo.
16. Se duas requisições simultâneas abrem Entrega com a mesma Fatia (caminho de escrita: abertura da Entrega), a API deve aceitar uma e recusar a outra com `entrega.fatia-em-entrega` (409), nunca 500.
17. Quando a API devolve erro de domínio (inclusive `entrega.main-vermelha` e `entrega.projeto-com-fluxo-parado`), a tela deve mostrar a mensagem e manter o formulário preenchido, sem estado intermediário; no sucesso deve navegar para `/entregas/<id>`.
18. Quando o Membro marca Fatias na aba Prontas do Painel e usa Abrir Entrega, a tela deve levar à rota de Abertura com essas Fatias pré-selecionadas; sem `permissoes.podeAbrir`, o botão deve ficar desativado com o motivo.

## Testes
Marca `E1a` em todos (formato por stack em `docs/agents/orchestration.md`).
- **Domínio/Aplicação (xUnit):** travas de dependência, limpeza, flag obrigatória e Projeto incompleto (7–11), nome (6), resolução das Fatias pelo servidor (4), leitura da abertura (1).
- **Integração (PostgreSQL real, RabbitMQ real):** migração expand-only do `Nome`; leitura do mapa com `Depende de`, `-L`; corrida com barreira nas duas aberturas (16); contrato OpenAPI das rotas e do Painel.
- **API (HTTP):** `404` com flag desligada (2), `403`/`404`/`409`/`422` (5, 6, 12).
- **Frontend (Vitest + Playwright):** tela de Abertura, versão prevista, botão desativado com motivo, Conferência, Painel com caixas e Abrir Entrega (3, 13–15, 17, 18); E2E com axe nas telas novas, no preview e com a API de exemplo.
