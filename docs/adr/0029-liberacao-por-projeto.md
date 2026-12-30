# ADR-0029 — Liberação por Projeto: só a API, ou a API e o front

Status: Aceito · 2026-12-30 · Refina as ADRs 0019, 0023 e 0028 (o que não é citado aqui continua valendo) · Decidido pelo dono

## Contexto

A Liberação era por Fatia inteira: marcar uma Fatia `api + frontend` ligava o flag nos dois Projetos. Existe o caso de, na mesma Entrega, querer liberar uma Fatia inteira e, nas outras, só a API, deixando a tela para depois.

## Decisão

- **A escolha é por Projeto dentro da Fatia**, e só há duas formas: **só a API**, ou **API e front**. Nunca só o front: marcar o front marca a API (ADR-0028).
- **Liberada em parte** é o estado da Fatia com a API ligada e o front desligado. O que ficou para trás vai para **Aguardando liberação**.
- **Liberar o que ficou depois** não roda smoke nem ZAP, como toda liberação posterior. Só liga os Projetos que faltam.
- **Desligar** é escolha da pessoa: a Fatia inteira ou qualquer Projeto dela, **inclusive só a API**. Com o front ligado e a API
  desligada a tela avisa, e não impede. Quando a pessoa escolhe o Projeto, a trava de dependência inversa (ADR-0019) não se
  aplica; ela continua valendo para desligar a Fatia inteira. Vale na tela da Entrega e na gaveta da Fatia no Painel.
- **Acompanhar:** a Entrega lista o flag de produção por Fatia e Projeto, com a situação e o link da pipeline.
- **Avisar antes de abrir:** se o código da Fatia já está em produção num Projeto (subiu junto com outra Entrega), a Abertura
  diz isso antes de a pessoa confirmar.
- **Excluir só uma parte não existe.** Fatia liberada em parte não pode ser excluída.
- O Projeto que fica para depois tem o flag gravado como **desligado**; nada dele é aplicado no cluster.

## Consequências

- A tela da Entrega mostra uma caixa por Projeto de cada Fatia.
- O estado `liberada-em-parte` entra na lista de Entregas e no Painel como o que ainda espera decisão.
