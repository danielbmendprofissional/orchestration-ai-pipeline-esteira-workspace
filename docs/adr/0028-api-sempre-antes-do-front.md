# ADR-0028 — A API sempre anda antes do front

Status: Aceito · 2026-12-29 · Refina as ADRs 0018 e 0023 (o que não é citado aqui continua valendo) · Decidido pelo dono

## Contexto

A ordem entre Projetos só existia quando alguém marcava o `Depende de` no cadastro, e mesmo marcada ela não valia para aprovar o QA nem para confirmar a produção. Na prática, o front subia junto com a API, ou antes dela. A regra do negócio é uma só: em qualquer aplicação que usa a Esteira, a API roda antes do front.

## Decisão

- **A ordem sai da Stack do Projeto**: o Projeto Angular depende de cada Projeto .NET da mesma Aplicação. Ninguém marca nada. O `Depende de` cadastrado continua valendo para as outras ordens; um cadastro que mande a API esperar o front é ignorado. Projeto da própria Esteira fica fora (ADR-0021).
- **Disparo do QA**: na abertura, só o QA da API dispara. O do front dispara sozinho quando o deploy da API no QA termina (aguardando aprovação, concluído ou pulado).
- **Aprovar e confirmar**: o QA e o HML do front só são aprovados depois que os da API foram; a produção do front só é confirmada depois que a da API terminou. Reprovar segue livre.
- **Vale só dentro da mesma Entrega.** Uma Entrega só de front anda sozinha.
- **A regra é do produto, não da publicação da própria Esteira.** Quando desenvolvo a Esteira, continuo publicando a API e o front em paralelo.

## Consequências

- A abertura com API e front fica mais longa no QA: o front só começa depois do deploy da API.
- A tela mostra que o front está aguardando a API, e o botão de aprovar dele fica indisponível.
