# Onde as telas construídas estão atrás dos protótipos

Comparei em 28/12/2026 os protótipos (`prototipos/`) com o front na configuração `preview` (dados de demonstração), em
1600 px. Os protótipos continuam sendo a referência visual. Exceções, Auditoria e Pedir hotfix ainda não comparei.

## Entrega (a maior diferença)

- Falta o **mapa de etapas**: uma faixa por Fluxo num quadro só, com a Abertura e a **Liberação** nas pontas,
  "você está aqui", legenda e cartões grandes. Hoje são faixas finas separadas, sem Liberação.
- Falta o cabeçalho: nome da Entrega, número, versões previstas, quantidade de Fatias, quem abriu e **Abrir no
  GitLab**. Hoje o título é "Entrega de <Aplicação>".
- Falta o detalhe da etapa: contagem de achados por severidade, Artefato, flags do ambiente, agentes, DAST, gate e
  deploy.

## Aguardando você

- Falta o botão de ação em cada linha (Revisar, Aprovar QA, Confirmar produção) e o ícone por tipo.
- Faltam as evidências coloridas (CI verde, DAST, réplicas, avisos).
- Hoje são cartões altos; o protótipo é uma lista compacta agrupada.

## Painel de Fatias

- Faltam o resumo no topo, a contagem em cada aba e a aba **Em Entrega**.
- O protótipo pagina (8 por página, "Ir para"); a comparação com muitos itens mostra a tela atual só rolando.
- O progresso em texto ("spec aprovada, execução não começou", "CI verde, aguardando você") não aparece.

## Abrir Entrega

- Faltam os passos numerados com o estado (Pendente/Completo), o desenho das etapas em cada tipo e a **ordem** dos
  Fluxos ("valuto-api → valuto-frontend").

## Aplicações

- Faltam as colunas **Entregas abertas** e **Seus papéis**, a contagem nos filtros e a paginação.
- Nada indica que a linha abre o detalhe (sem a seta).

## Entregas (quase igual)

- Faltam os números (`E-40`, `H-3`), o selo **Você** na coluna Vez e a etapa escrita junto do estado.
