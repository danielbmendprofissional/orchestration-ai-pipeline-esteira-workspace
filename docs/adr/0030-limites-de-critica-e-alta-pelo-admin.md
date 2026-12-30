# ADR-0030 — Limite de Crítica e Alta: 0 por padrão, o admin pode aumentar

Status: Aceito · 2026-12-30 · Muda o critério 11a da spec de cadastro de Aplicação · Decidido pelo dono

## Contexto

Em QA, HML e produção a Política era um piso fixo: nenhuma Crítica nem Alta passava sem Exceção, e ninguém podia mudar. Um sistema legado com muitos achados antigos ficaria preso a uma Exceção por tipo, renovada a cada 90 dias.

## Decisão

- O padrão continua: modo `bloqueia`, Crítica 0 e Alta 0.
- O **admin (MOR)** pode aumentar o limite de Crítica e Alta, ou deixar sem limite, em QA, HML e produção de uma Aplicação.
- O modo continua sempre `bloqueia` nesses três Ambientes, para todos.
- Quem edita a Política sem ser admin continua só endurecendo. Ele pode salvar mantendo o limite que o admin definiu.
- Toda mudança vai para a Auditoria com quem fez, o antes e o depois.

## Consequências

A segurança de uma Aplicação passa a depender de uma decisão registrada do admin, e não só de Exceções com validade. O limite aumentado não vence sozinho: a tela marca o Ambiente como `afrouxada`.
