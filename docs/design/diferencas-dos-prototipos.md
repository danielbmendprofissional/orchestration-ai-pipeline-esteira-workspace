# Onde as telas diferem dos protótipos

Em 28/12/2026 refiz as telas do front a partir do HTML dos protótipos (`prototipos/`): mesma estrutura, mesmas classes
e o mesmo CSS (`esteira-frontend/src/proto/`, um arquivo por tela sobre a base de `base.css`). O protótipo é a
especificação da tela: mudou a tela, muda o protótipo junto.

A versão anterior deste documento dizia que sobrava pouca diferença. Não era verdade: eu tinha ajustado as telas que já
existiam comparando fotos, sem partir do protótipo.

## Falta porque a API não entrega o dado

- **Entrega:** número `E-12`, stack e versão atual de produção, título das Fatias e links de issue, MR e commit, "Vão
  junto" e MRs sem Fatia, "coberta por Exceção" nos contadores, DAST e réplicas, bloco Versão/Ordem/Backup do PRD.
- **Rollback:** os passos saem só do estado. Faltam datas do pedido e do fim, tentativa, link da pipeline, versão alvo,
  deploy por Destino e código da falha.
- **Painel:** número de Fatias por Aplicação no seletor, "Entrega superada", flags por ambiente, link da Entrega e o
  grupo de Fatias na Liberação.
- **Entregas e Abrir Entrega:** `E-12`/`H-3`, selo "Você", grupo do GitLab e MRs sem Fatia.
- **Aplicações:** em produção, branch, link do GitLab, entregas abertas, papéis no cabeçalho, contagem de exceções, MOR.
- **Exceções:** código `SEC-nnnn`, repositório, arquivo e linha do achado.
- **Auditoria:** antes e depois na linha, código `AUD-`, Exportar CSV.
- **Aguardando você:** estado por evidência (aparecem sem cor) e de quem veio o pedido.
- **Sino de avisos** no topo: não existe no app.

## Difere por decisão

- Painel: tabela resumida (Fatia, Aplicação, Projeto, Risco, Estado e Abrir); ações e progresso ficam na gaveta, a idade
  também.
- Aplicações: aba **Configuração** (workspace, teto de custo, prazo de limpeza), que o protótipo não tem.
- Entrega: Deploys por Destino é uma seção, não uma aba; etapa pulada não fica apagada, por causa do contraste.
- Até 760 px o mapa de etapas vira lista vertical.

## Ainda não refeito no visual do protótipo

Gavetas da Entrega (Atalho, Excluir, Substituir), conteúdo da aba Análises, Notas de entrega e Backups.
