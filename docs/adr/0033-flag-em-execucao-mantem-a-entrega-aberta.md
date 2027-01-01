# Entrega com flag em execução fica em Abertas

Ligar ou desligar uma Fatia de uma Entrega concluída é trabalho em andamento naquela Entrega.

- **Lista e painel.** Enquanto o flag é ligado ou desligado em produção, ou se isso falhou, a Entrega sai de Concluídas e volta para Abertas, dizendo "Ligando flag", "Desligando flag" ou "Falha no flag". Terminado, volta para Concluídas.
- **Só na leitura.** A situação gravada da Entrega não muda: ela continua encerrada, como na encerrada com rollback em andamento.
- **Na tela da Entrega.** O botão da ação fica no lugar, inativo, até a pipeline terminar. O aviso do topo e a Liberação mostram o andamento; o carregando que cobre a tela não aparece.
