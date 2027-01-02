# Onde as telas diferem dos protótipos

Em 28/12/2026 refiz as telas do front a partir do HTML dos protótipos (`prototipos/`): mesma estrutura, mesmas classes
e o mesmo CSS (`esteira-frontend/src/proto/`, um arquivo por tela sobre a base de `base.css`). O protótipo é a
especificação da tela: mudou a tela, muda o protótipo junto.

A versão anterior deste documento dizia que sobrava pouca diferença. Não era verdade: eu tinha ajustado as telas que já
existiam comparando fotos, sem partir do protótipo.

## Falta porque a API não entrega o dado

- **Entrega:** número `E-12`, stack e versão atual de produção, título das Fatias e links de issue, MR e commit, "Vão
  junto" e MRs sem Fatia, "coberta por Exceção" nos contadores, DAST e réplicas, bloco Versão/Ordem/Backup do PRD.
- **Rollback:** os passos saem só do estado. Faltam tentativa,
  deploy por Destino e código da falha. O link da pipeline o rollback já tem.
- **Painel:** número de Fatias por Aplicação no seletor, "Entrega superada", flags por ambiente, link da Entrega e o
  grupo de Fatias na Liberação.
- **Entregas e Abrir Entrega:** `E-12`/`H-3`, selo "Você", grupo do GitLab e MRs sem Fatia.
- **Aplicações:** em produção, branch, link do GitLab, entregas abertas, papéis no cabeçalho, contagem de exceções, MOR.
- **Exceções:** código `SEC-nnnn`, repositório, arquivo e linha do achado.
- **Auditoria:** antes e depois na linha, código `AUD-`, Exportar CSV.
- **Aguardando você:** estado por evidência (aparecem sem cor) e de quem veio o pedido.
- **Sino de avisos** no topo: não existe no app.
- **Gaveta de Atalho:** o quadro "Achados bloqueantes" com a contagem.
- **Cartões de severidade:** a API não conta o que foi coberto por Exceção, então a legenda não diz "N coberta por
  Exceção"; mostra "sem Exceção", "não bloqueiam", "informativas" ou "nenhuma".
- **Liberando:** a gaveta da Fatia tem o link "Acompanhar a pipeline"; o protótipo não desenha esse estado.

## Difere por decisão

- Painel: tabela resumida (Fatia, Aplicação, Projeto, Risco, Estado e Abrir); ações e progresso ficam na gaveta, a idade
  também.
- Aplicações: aba **Configuração** (workspace, teto de custo, prazo de limpeza), que o protótipo não tem.
- Entrega: Deploys por Destino é uma seção, não uma aba; etapa pulada não fica apagada, por causa do contraste.
- Até 760 px o mapa de etapas vira lista vertical.

## Sem protótipo

A gaveta **Substituir** não está desenhada em protótipo nenhum: usa o mesmo formato das outras gavetas.

## Acrescentado no app em 30/12/2026, sem desenho no protótipo

- **Paginação** em todas as listas e tabelas (5, 10 ou 20 por página; começa em 5).
- **Desligar** é um pop-up (tela da Entrega e gaveta da Fatia no Painel): caixas por Projeto, aviso se a API sai e o front fica, e motivo (ADR-0029).
- **Liberação:** tabela "Flags em produção" na Entrega (Fatia, Projeto, situação, pipeline).
- **Abertura:** aviso no Fluxo quando o código da Fatia já está em produção.
- **Quem ordenou:** o campo sugere as pessoas com papel na Aplicação e aceita nome digitado.
- **Reviews:** escolher a validade do preview (até 1 ano) e **Prorrogar**.
- **Mapa da Entrega:** faixa "aguardando a API" no Fluxo do front (ADR-0028).

## Filtro por Aplicação (30/12/2026)

Entregas, Exceções, Auditoria, Aguardando você, Painel e Reviews usam o mesmo seletor com busca. Os protótipos de
Exceções, Auditoria e Aguardando você ainda desenham um `select`: vale o seletor. Nas três a escolha é de uma
Aplicação só, porque a API aceita uma.

## Aviso da `main` (30/12/2026)

A tela tem um bloco que os protótipos não desenham: na Abertura e no Painel de Fatias (quando há Fatia Pronta), cada
Projeto com a pipeline da `main` rodando, parada ou com falha aparece com o link da pipeline. Vem de
`GET /api/v1/aplicacoes/{id}/main` e se atualiza sozinho enquanto há pipeline rodando.

## Espera do GitLab, exceção para produção e Política do admin (30/12/2026)

- **Entrega:** enquanto há Ação na fila ou o GitLab ainda não avisou a Etapa, aparece a faixa "Aguardando o GitLab" com o
  indicador girando. Vem de `aguardandoGitLab` em cada Fluxo, some sozinha e a consulta de 3 s para junto.
- **Entrega, produção:** quando o Confirmar é recusado pelo que o QA achou, aparece o botão "Abrir exceção para
  produção", para quem aceita exceção em lote.
- **Política de segurança:** para o MOR, Crítica e Alta são editáveis em QA, HML e produção, e o Ambiente aumentado
  aparece como `afrouxada` (ADR-0030).

## Entrega concluída com rollback (01/01/2027)

- O protótipo mostra "Liberação falhou" como segundo passo de "O que aconteceu". A tela mostra "Rollback pedido", com quem
  pediu e o motivo: o rollback também pode ser pedido sem a Liberação ter falhado, e a leitura não guarda essa falha.
