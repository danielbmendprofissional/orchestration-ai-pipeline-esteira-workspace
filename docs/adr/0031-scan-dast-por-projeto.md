# ADR-0031 — Scan DAST por Projeto: completo, superficial ou desligado

Status: Aceito · 2026-12-31 · Muda o item DAST das ADRs 0020 e 0021 (varredura ativa sempre no qa) · Decidido pelo dono

## Contexto

O scan ativo leva até 15 minutos e grava dados. Nem todo Projeto precisa dele a cada publicação, e a escolha só existia como variável de CI (`DAST_ENABLED`), fora da Esteira e sem auditoria. O HML, previsto com scan passivo, não rodava scan nenhum.

## Decisão

- Cada Projeto tem um **Scan DAST**: `completo`, `superficial` (padrão) ou `desligado`, na aba DAST da Aplicação.
- Completo e superficial diferem só no `qa` (ativo ou passivo). No `hml` e na liberação em produção o scan é sempre passivo. Desligado vale para todos os Ambientes.
- Muda quem edita a Política (Aprovador técnico e MOR), com auditoria.
- A escolha vai na resposta do `esteira-abrir` (`dast`) e vale mais que a variável do projeto.
- Os repositórios da própria Esteira não consultam a Esteira: usam `DAST_SCAN` no `.gitlab-ci.yml`, com a lista no New pipeline.

## Consequências

Cada publicação no `qa` de um Projeto no superficial ganha poucos minutos; no completo, até 15, ocupando o runner. Quem desliga deixa o Projeto sem teste em execução, e isso fica registrado.
