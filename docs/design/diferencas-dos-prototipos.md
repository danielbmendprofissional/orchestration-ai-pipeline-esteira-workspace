# Onde as telas construídas diferem dos protótipos

Comparei em 28/12/2026 os protótipos (`prototipos/`) com o front na configuração `preview` (dados de demonstração), em
1600 px, e levei as telas até eles: Entrega, Aguardando você, Painel de Fatias, Abrir Entrega, Aplicações e Entregas.
Os protótipos continuam sendo a referência visual. Exceções e Pedir hotfix ainda não comparei.

## O que ainda difere, de propósito

- **Número da Entrega e do hotfix** (`E-40`, `H-3`): não existe. Pede uma sequência nova no banco, e o identificador
  que sai da API é o GUID (ADR-0014).
- **Selo "Você"** na coluna Vez (Entregas): a API não calcula por linha se a vez é de quem está olhando.
- **Cartão de Hotfix** (Abrir Entrega): segue o comportamento que construí (QA e HML), não o pulo do protótipo.
- **Evidências do Aguardando você:** aparecem sem cor, porque chegam como texto, sem dizer se é bom ou ruim.
- **Abas do Painel:** contagem entre parênteses, não em selo.
- **Auditoria:** falta o **Exportar CSV** do protótipo. Nenhuma spec pede.
