# Avaliação de UX do salão

Uso real no Chrome em 390 × 844 (e conferência rápida em 1280 px), com uma conta nova: "Studio Bela Flor". Notas: 4 impede, 3 atrapalha muito, 2 incomoda, 1 acabamento.

## Problemas e situação

| Tela | Problema | Nota | Situação | Commit |
| --- | --- | --- | --- | --- |
| Remarcar | Com o horário escolhido, o botão ficava abaixo da tela e a rolagem não chegava nele | 4 | Resolvido, remarcado de novo pelo celular | `3d66a4c` |
| Configurações | Salvar ficava fora da tela ao editar; "Receber no salão" parecia marcado sem estar salvo | 3 | Resolvido | `1197f26` |
| Disponibilidade | Não era óbvio como criar a pausa do almoço | 3 | Resolvido com "Adicionar pausa" | `433b836` |
| Página da cliente | Erro longe do campo, que não sumia ao corrigir | 3 | Resolvido | `1fddb5b` |
| Página da cliente | Cliente nova via "Que bom ter você de volta" e precisava de mais um toque | 2 | Resolvido, vai direto aos procedimentos | `1fddb5b` |
| Página da cliente | Resumo cobria os horários, revisão abria rolada, "R$ 0,00 · No atendimento" confuso | 2 | Resolvido | `1fddb5b` |
| Cancelar e remarcar | Dizia "A cliente foi avisada", mas o aviso só existe na página do salão | 3 | Texto corrigido; envio automático depende do backend | `3d66a4c` |
| Concluir, cancelar, falta, lembrete | Botões soltos no meio da tela; erro continuava após corrigir | 2 | Resolvido | `3d66a4c`, `763dc7c` |
| Detalhe do agendamento | Aviso amarelo em todo atendimento futuro; aba cortada com "…" | 2 | Resolvido | `3d66a4c`, `0acdbb4` |
| Procedimentos | Tocar no cartão não fazia nada; "Sem descrição"; sinal não aparecia | 2 | Resolvido | `61fc60e` |
| Procedimento | Opcionais sem identificação; seletores em inglês; sinal sem Pix não cobrava nem avisava | 2 | Resolvido, com aviso | `61fc60e` |
| Novo agendamento | Nome longo cortado na lista; "Cadastrar nova" como texto solto | 2 | Resolvido | `1caf1ed`, `3d66a4c`, `0acdbb4` |
| Clientes e lembretes | Buraco nos filtros; ações do lembrete escondidas | 2 | Resolvido | `763dc7c` |
| Ficha | Nome repetido, "Métricas", datas apagadas no histórico | 1 | Resolvido | `763dc7c` |
| Link | Endereço quebrado, botões de 28 px, sem ver a própria página | 2 | Resolvido | `f8d7965` |
| Primeiros passos e Revisão | Botões de 27 px, preço quebrado em duas linhas | 2 | Resolvido | `f8d7965` |
| Agenda vazia | Mensagem e Compartilhar repetidos | 1 | Resolvido | `3d66a4c` |
| Faturamento | Cartão de atendimento com cerca de 370 px e campos vazios; "Restante" sem sinal | 2 | Resolvido no celular | `8419da1` |
| Painel | Título colado no topo, contador cobrindo o sino, contornos fortes | 1 | Resolvido | `1caf1ed` |
| Computador | Filtros e faixa desalinhados, ícone de procedimento vazio | 1 | Resolvido | `0acdbb4` |
| Procedimentos, Clientes e Lembretes | Sem conexão, a tela pedia para tentar de novo, mas não tinha botão | 2 | Resolvido com "Tentar novamente" | `ac08247` |
| Faturamento | Campo de período baixo, com rótulo e valor apertados | 1 | Resolvido | `ac08247` |
| Página da cliente | Sem conexão, dizia "Salão não encontrado"; procedimentos e horários não tinham como tentar de novo | 3 | Resolvido, com mensagem própria para cada caso | `ce5cb34` |
| Menu | "Disponibilidade" não é a palavra que a dona do salão usa | 1 | Resolvido, agora é "Horários" | `b7d1b80` |
| Página da cliente | "Outra pessoa" e "Sair" faziam a mesma coisa | 1 | Resolvido com um botão só | `4e2e0fa` |
| Cancelar e remarcar | Depois de confirmar, avisar a cliente ficava por conta da memória | 3 | Resolvido com "Avisar pelo WhatsApp" e mensagem pronta | `aa454b1` |

## Ficou de fora

| Tela | O que | Nota | Motivo |
| --- | --- | --- | --- |
| Cancelar e remarcar | O aviso fora da página do salão não é automático | 2 | Notificação no celular fica para depois do MVP |
| Remarcar | O próprio agendamento conta como ocupado, e o dia dele pode aparecer sem vaga | 2 | Depende do backend |
| Disponibilidade | Dias especiais só vêm de 31 em 31 dias, por isso "Buscar mais adiante" | 1 | Limite da API |
| Faturamento | Fuso do salão continua à vista | 1 | Documentação pede o fuso explícito |
| Primeiros passos | Aviso "Salão criado" repete o título da tela | 1 | Regra do projeto pede aviso em toda ação |

## Repetição das tarefas

- Tarefa 1 (criar o salão): não repetida, porque a conta já tem salão. O código dessa tela não mudou, mas ela usa os estilos globais alterados.
- Tarefas 2 a 10: refeitas no Chrome depois das correções. Na 2, com um serviço simples; o de sinal e o de nome longo são da primeira rodada. Na 3, com um dia aberto e fechado, a pausa e um dia especial. Na 4, só a tela, sem trocar a forma de recebimento.
- Tema claro conferido nas telas principais do painel, no Novo agendamento, no Novo procedimento e na página da cliente.
- Carregamento e queda de conexão simulados na abertura das telas do menu e da página da cliente. Nas telas corrigidas, "Tentar novamente" recuperou o conteúdo com a conexão de volta.

## Não testado

- iPhone de verdade, teclado aberto e gesto de arrastar: a moldura não simula.
- Pagamento por Pix, checkout e sinal pago: o ambiente está em produção.
- Envio de imagens e abertura do WhatsApp.
- Queda de conexão no meio de um salvamento, na ficha da cliente e no detalhe do agendamento.
- Tema claro na ficha da cliente, no detalhe do agendamento e nas janelas de confirmação.
