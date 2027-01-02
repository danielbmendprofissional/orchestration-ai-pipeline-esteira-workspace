# ADR-0034 — Os ambientes são os que o Projeto definir

Status: Em grooming (02/01/2027). Quando aceita, substitui as regras das ADRs 0021 e 0023 que exigem o `qa` e a produção.

## Decidido

- Quem define os ambientes é o dono da aplicação, **por Projeto**. Qualquer combinação de QA, HML e produção funciona.
- Pelo menos um dos três é obrigatório (por enquanto). O Review não conta.
- A imagem nasce no **primeiro ambiente ligado**, na ordem QA, HML, produção, e a mesma imagem segue para os próximos.
- **Sem produção:** a Entrega termina quando o último ambiente é aprovado. Não há Liberação, e as Fatias contam como
  liberadas.
- **Versão `X.Y.Z` é só de produção.** Sem produção não há versão.
- **Só produção:** o Publicador confirma, publica com os flags desligados e faz a Liberação. O gate de segurança barra
  igual; o DAST é só o passivo.

## Em aberto

Hotfix, rollback, Atalho, API antes do front com ambientes diferentes, mudança de cadastro com Entrega aberta e o
template publicar em HML.
