# 19 — Backups pré-publicação na tela da Entrega (X4)

risco: alto   <!-- migração e entrada nova na rota da pipeline -->
flag: Features:X4
base: workspace@00ba8e9 · esteira-api@850b8b7 · esteira-frontend@c1e3cdc · 2026-12-26

## Contexto necessário

- `docs/mudancas-template.md` 4.2 e `docs/mudancas-infra.md` item 3.
- `docs/contrato-gate-e-resultado.md` (campo `notas`: o `backup` segue o mesmo padrão).
- `docs/adr/0025-*` (a Esteira fora do esquema; restore não é rollback).
- `docs/design/principios.md`.

## Ideia

Antes da migration de produção o template faz um `pg_dump` (template-ci#6). Quem acompanha a Entrega precisa saber quais backups existem, para pedir um restore ao MOR.

Decisões (aprovadas pelo humano em 2026-12-26): API e tela agora, template e infra depois (template-ci#6, ai-infra#3); a Entrega mostra os 3 mais recentes da Aplicação (nome, versão, data) a quem a enxerga; **sem botão de restore** (manual, só MOR).

**Fora:** fazer, guardar, apagar, baixar ou restaurar o arquivo.

## Dados

`BackupPrePublicacao`: `FluxoId` (único), `Nome`, `Local`, `FeitoEm`. Aplicação, Projeto e versão vêm do Fluxo, nunca do corpo. Migration só adiciona a tabela. As linhas antigas ficam; a leitura corta em 3.

## Backend

- `esteira-resultado` ganha o campo opcional `backup: { "nome", "local" }`, só em `env=production`. `nome`: 1–200 em `[A-Za-z0-9._-]`; `local`: 1–500, texto puro. O `gate` não o lê. Publicado no OpenAPI `pipeline-v2`.
- `GET /api/v1/entregas/{entregaId}/backups` → `[{ nome, projeto, versao, feitoEm }]`, do mais recente para o mais antigo, no máximo 3 (sem paginação). `local` não é devolvido. Acesso igual ao das Análises.
- `local` e `nome` são texto de terceiro: nunca em log.
- **Concorrência:** reenvio do job substitui; corrida no índice único cai no laço de repetição que o `resultado` já tem.

## Frontend

Bloco "Backups antes de publicar" na tela da Entrega: nome, Projeto, versão (ou "sem versão") e data; texto dizendo que o restore é manual e feito pelo MOR. Estados: carregando, vazio, erro com "tentar de novo". Atualiza com o `entrega.atualizada` que a tela já trata. Serviço de preview com dados de exemplo.

## Infra

N/A (guarda e dump: ai-infra#3 e template-ci#6).

## Critérios (EARS)

1. Quando o `esteira-resultado` de `production` traz `backup` válido, a API deve gravar o backup do Fluxo com a data do recebimento.
2. Quando o mesmo Fluxo envia outro `backup`, a API deve substituir o anterior.
3. Se o `backup` é inválido ou vem em outro `env`, a API deve responder `422 pipeline.corpo-invalido` sem gravar nada.
4. Enquanto `Features:X4` está desligada, a API deve aceitar e descartar o campo.
5. Quando a leitura é pedida, a API deve devolver os 3 backups mais recentes da Aplicação da Entrega, com a versão do Fluxo de cada um.
6. Se a Entrega não existe ou a pessoa não tem acesso, a leitura deve responder `404 entrega.nao-encontrada`.
7. Enquanto `Features:X4` está desligada, a leitura deve responder `404`.
8. O contrato do `backup` deve estar em `docs/contrato-gate-e-resultado.md`.
9. A tela da Entrega deve mostrar os backups (nome, Projeto, versão, data), sem ação de restore.
10. Se não há backup, a tela deve mostrar o estado vazio; se a leitura falha, o erro com "tentar de novo".
11. Enquanto `Features:X4` está desligada no front, o bloco não deve aparecer nem chamar a API.

## Testes

Todos com `[Trait("Fatia", "X4")]` (front: `X4` no nome do `describe`).

- **API (integração/HTTP):** 1, 2, 3, 4, 5, 6, 7.
- **Revisão:** 8.
- **Front (unitário):** 9, 10, 11.
