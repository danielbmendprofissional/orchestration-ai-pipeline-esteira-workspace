# Falha visível na Esteira e registro de resultado que se repete

Quando uma pipeline falha, a Esteira mostra o que falhou sem exigir o GitLab, e toda falha tem uma saída na tela.

- **Gaveta da execução.** Na Etapa (que falhou ou está em execução) e na Liberação (por Projeto), uma gaveta mostra os passos da pipeline (incluindo as filhas), as mensagens de erro, o link e o que dá para repetir. Foi a opção B dos protótipos (`docs/design/prototipos/falha-b.html`).
- **Só o que a pipeline marca.** Da saída de um job saem apenas as linhas `[ERRO]` e o detalhe recuado delas, com teto de 20 linhas. O log inteiro não chega à API nem à tela. Passo que falha sem marcar mensagem manda abrir a pipeline.
- **Registro que falha não derruba a Liberação.** Se as únicas linhas de erro são a recusa da Esteira ao resultado (`[ERRO] A Esteira respondeu`), o que tinha de ser publicado foi publicado: a Fatia fica **Liberada**, com aviso, e **Registrar o resultado de novo** repete só aquele job. Vale para o flag em produção; nas Etapas, o caminho continua sendo Reexecutar.
- **Sem permissão nova e sem banco novo.** O token do bot (escopo `api`) já lê jobs e log e repete job. O aviso é um código na Ação do bot que já existia.
- **Quem vê e quem age.** Vê quem vê a Entrega. Registrar de novo é de quem já pode mexer no flag.

A leitura é feita só quando a gaveta abre (e uma vez no fim de uma pipeline de flag que falhou), então o custo não cresce com o número de Aplicações paradas.
