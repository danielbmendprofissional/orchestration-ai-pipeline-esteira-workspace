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

- **Hotfix e rollback:** só existem em produção.
- **Atalho:** pula os ambientes que a pessoa marcar, um ou vários de uma vez; vem tudo marcado. A imagem nasce no
  primeiro ambiente não pulado.
- **DAST:** roda no ambiente onde a imagem nasce, seja qual for.
- **API e front com ambientes diferentes:** o front espera a API só nos ambientes que os dois têm; a Abertura avisa.
- **Mudança de cadastro com Entrega aberta:** a Entrega fica com os ambientes de quando foi criada.
- **Escopo:** template, repositório de deploy e Esteira. O HML é criado só na `apresentacao`, para teste.

## Em aberto

- Se o último ambiente pode ser pulado no Atalho.
- Varredura **ativa** do ZAP em HML ou produção, quando a imagem nasce lá (hoje nunca: ADR-0031).
