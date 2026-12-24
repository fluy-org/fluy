# Salão — Notificações no celular

## Objetivo

Avisar o salão mesmo com o Fluy fechado: agendamento novo, cancelamento, pagamento, lembrete do dia e o próximo atendimento.

## Passo a passo (ativar)

1. No menu do painel, a pessoa abre **Notificações no celular**. O sino de avisos também tem o atalho.
2. Toca em **Ativar notificações**.
3. O aparelho pergunta se o Fluy pode enviar notificações. Ela permite.
4. A tela passa a mostrar as opções, todas ligadas, com o próximo atendimento em 30 minutos.

### Instalar o Fluy no celular

A tela ensina a colocar o Fluy na tela inicial. No celular mostra os passos daquele aparelho; no computador, os do Android e os do iPhone. Quem já abriu pelo ícone não vê o guia. No Android a instalação é opcional:

1. Abrir o Fluy no Chrome e tocar nos três pontinhos.
2. Tocar em **Adicionar à tela inicial** e em **Instalar**.
3. Abrir pelo ícone novo e ativar as notificações.

### No iPhone

O iPhone só permite notificação com iOS 16.4 ou mais novo e com o Fluy na tela de início. Antes disso a tela mostra como fazer:

1. Abrir o Fluy no Safari, tocar em **Compartilhar** e em **Adicionar à Tela de Início**.
2. Abrir o Fluy pelo ícone novo e entrar na conta.
3. Voltar a **Notificações no celular** e ativar.

## Passo a passo (receber)

1. O evento acontece e a notificação chega.
2. A pessoa toca nela.
3. O Fluy abre no agendamento, em uma aba nova quando está no navegador, para não tirar a pessoa do que já estava fazendo. Lembrete sem agendamento abre a tela de lembretes.

## Opções

| Opção | O que chega | Começa |
| --- | --- | --- |
| Novos agendamentos | Agendamento feito pela cliente e pagamento confirmado | Ligada |
| Cancelamentos | Cancelamento feito pela cliente | Ligada |
| Próximo atendimento | Serviço, cliente e horário, com 10 min, 30 min, 1 hora ou 2 horas de antecedência | Ligada, 30 min |
| Lembretes do dia | Lembrete que vence hoje | Ligada |

## Regras de negócio

- **Ativar e desativar vale só para o aparelho em uso.** As opções são da pessoa naquele salão e valem para todos os aparelhos dela.
- **O sino não muda.** As opções controlam só o celular; o sino continua mostrando tudo e é a garantia.
- **Pagamento após o prazo sempre avisa**, com qualquer combinação de opções, porque pede uma ação envolvendo dinheiro.
- **Reserva paga pelo site avisa só quando o pagamento confirma.**
- **Próximo atendimento:**
  - só para agendamento com status Agendado;
  - uma vez por horário marcado. Cancelado não avisa; remarcado avisa pelo horário novo, mesmo que tenha sido remarcado para dentro da antecedência;
  - agendamento criado, ou com o pagamento confirmado, depois que a antecedência já passou não avisa: a pessoa acabou de saber dele;
  - trocar a antecedência vale para os próximos envios e não repete um horário já avisado. Ao aumentar a antecedência, um agendamento criado depois do novo momento de aviso não avisa;
  - se o servidor atrasar, avisa apenas se o atendimento ainda não começou, com o tempo real que falta;
  - não cria item no sino.
- **Um aparelho pertence a uma conta só.** Ativar em outra conta transfere o aparelho. Se outra conta entrar no painel sem que a anterior tenha saído, o aparelho é desligado.
- **Até 10 aparelhos por pessoa.** O 11º desliga o que foi ativado há mais tempo.
- **O lembrete do dia chega quando o dia começa**, no fuso do salão, porque é quando ele vence.
- **Sair da conta desliga aquele aparelho.** Para voltar a receber, é preciso ativar de novo.
- **Se o navegador trocar ou perder o registro do aparelho sozinho, o Fluy religa** na próxima abertura do painel, sem perguntar nada. Só vale para a mesma conta e com a permissão ainda liberada; nunca depois de sair, de desativar ou de o servidor desligar o aparelho.
- **A ativação vale para o endereço do site em que foi feita.** Ativar em um endereço não vale em outro.

## Casos extremos (edge cases)

- **Permissão negada:** o Fluy não consegue perguntar de novo. A tela explica como liberar nas configurações do aparelho.
- **Navegador sem suporte:** a tela informa e não oferece o botão.
- **Navegador que aceita a permissão, mas não tem o serviço de notificação** (ex.: Helium): a ativação falha em até 30 segundos e a tela sugere outro navegador.
- **Fluy sem a configuração do servidor:** a tela informa que a função ainda não está disponível.
- **Serviço de notificação fora do ar:** o agendamento, o cancelamento e o pagamento seguem normalmente; o aviso fica no sino.
- **Fluy desinstalado ou dados do navegador apagados:** o aparelho é removido na próxima tentativa de envio.
- **Servidor parado:** o próximo atendimento só é enviado com o servidor ligado (ver [operação](../../operations/notificacoes-celular.md)).

## Dependências

- [Lembretes internos](./12-lembretes.md)
- [Gestão da agenda do dia](./06-agenda-dia.md)

## Roteiro de teste manual

1. Ativar em um celular e fechar o Fluy.
2. Agendar pela página da cliente: a notificação chega, e o toque abre aquele agendamento.
3. Cancelar pela página da cliente: chega o cancelamento.
4. Escolher 10 minutos em **Próximo atendimento** e criar um agendamento para daqui a 15: a notificação chega 10 minutos antes.
5. Desligar **Cancelamentos** e cancelar outro: não chega no celular, mas aparece no sino.
6. Sair da conta e agendar de novo: nada chega.
