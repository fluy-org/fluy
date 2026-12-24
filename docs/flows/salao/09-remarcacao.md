# Salão — Remarcação de agendamento

## Objetivo

Permitir que o salão mova um agendamento existente para outra data/horário (a pedido da cliente via WhatsApp ou por conveniência operacional), liberando o slot antigo, ocupando o novo, e mantendo o sinal já pago.

## Passo a passo

1. Salão abre o agendamento em `Agendado`.
2. Clica em **Remarcar**.
3. Sistema exibe o calendário mensal compartilhado para escolha da nova data/hora:
   - Mostra disponibilidade real (dias com vaga destacados, dias no passado e dias com override "sem atendimento" bloqueados, e área recolhível "Outro horário (encaixe)").
   - Considera a mesma duração do procedimento original e só a profissional do agendamento.
   - O próprio agendamento não conta como ocupado, nem nos dias nem nos horários.
   - As antecedências mínima e máxima não escondem dias do salão: elas limitam só a cliente.
4. Salão escolhe novo horário.
5. Sistema valida:
   - Slot livre no novo horário.
   - Novo horário respeita janelas de disponibilidade.
   - Novo horário não conflita com outros agendamentos.
6. Sistema exibe confirmação:
   - "Vai remarcar de [antigo] para [novo]. Depois, você pode avisar a cliente pelo WhatsApp."
7. Salão confirma.
8. Sistema:
   - Atualiza o agendamento (mesmo ID, mesmo UID do `.ics`, mas nova data/hora).
   - Incrementa o `SEQUENCE` do `.ics` para gerar um update.
   - Libera o slot antigo imediatamente.
   - Ocupa o novo slot.
   - Envia notificação à cliente com `.ics` de update (ver [notificação de alteração](../cliente/05-notificacao-alteracao.md)).
   - Registra a remarcação no histórico do agendamento.
9. O detalhe mostra **"Avisar pelo WhatsApp"**: abre a conversa da cliente com o novo horário já escrito, e o salão envia.

## Variações

- **Remarcação simples** (só mover data/hora): mais comum.
- **Remarcação para outro procedimento** (ex.: cliente quer trocar corte por escova): fora do MVP; se necessário, cancelar e criar novo.
- **Múltiplas remarcações no mesmo agendamento:** cada uma gera novo `.ics` com `SEQUENCE` maior.
- **Slot alvo tem `Reservado` pendente:** sistema bloqueia (respeita a reserva).
- **Salão desiste antes de confirmar:** nada muda.
- **Cliente cancela ao mesmo tempo que salão remarca (race):** o que chegar primeiro vence; segundo recebe erro.

## Regras de negócio

- **Sinal já pago é mantido** e vale para o novo agendamento.
- **Não é criado novo agendamento** — o mesmo ID/UID é atualizado (importante para o `.ics` de update funcionar).
- **Remarcação preserva:** cliente, profissional, procedimento, duração, sinal pago, valor pendente, imagens de referência, notas.
- **Muda apenas:** data, hora, slot ocupado.
- **Cliente é sempre notificada.**
- **A profissional não muda.** A disponibilidade do novo horário é avaliada apenas para a profissional do agendamento; se ela não atende ali, o horário não é oferecido.
- **Histórico de remarcações fica visível no detalhe** ("remarcado N vezes"), pela contagem dos eventos `remarcado`.
- **Slot antigo é liberado imediatamente**; slot novo é ocupado imediatamente.
- **Cliente NÃO pode remarcar sozinha pelo app** (decisão MVP) — precisa pedir ao salão via WhatsApp.
- **Encaixe fora da janela de disponibilidade é permitido, com aviso** (decidido). Data com override "sem atendimento" continua bloqueada — ali o salão decidiu conscientemente fechar.

## Dependências

- **Cálculo de disponibilidade** (para oferecer horários válidos).
- **Sistema de notificação à cliente** com `.ics` de update.
- **Histórico do agendamento** (registrar remarcações para auditoria).
- **Fluxo de cancelamento pela cliente** (para lidar com race).

## Casos extremos (edge cases)

- **Novo horário está fora da janela de disponibilidade:** permitido, com aviso (encaixe fora do horário é caso real).
- **Novo horário ultrapassa fim da janela:** mesma regra — permitido com aviso.
- **Novo horário cai em data com override "sem atendimento":** bloqueado.
- **Cliente muda de WhatsApp entre agendamento e remarcação:** notificação vai pro WhatsApp cadastrado no momento do agendamento (não muda automaticamente).
- **Salão remarca para o mesmo horário** (sem mudança real): **bloqueado, com erro de validação** (decidido). Aceitar como no-op gravaria um evento `remarcado` sem remarcação, inflando o `SEQUENCE` do `.ics` e o "remarcado N vezes", e disparando aviso de alteração para a cliente à toa.
- **Salão remarca para o passado:** **bloqueado, sem exceção** (decidido). Diferente do [agendamento manual](./05-agendamento-manual.md), onde o passado é aviso confirmável: ali é registro retroativo, aqui seria mover um atendimento para trás. Correção de dados não tem fluxo desenhado no MVP.
- **Cliente já adicionou o evento ao calendário e agora precisa atualizar:** ver fluxo de [notificação de alteração](../cliente/05-notificacao-alteracao.md).
- **Múltiplas remarcações em curto período:** cliente recebe múltiplos pushes; `SEQUENCE` incrementa a cada uma.

## Dúvidas em aberto

- **Salão pode remarcar em massa** (ex.: viagem de 3 dias, mover todos os agendamentos): fora do MVP; um a um.
- **Remarcação com custo/taxa:** fora do MVP; sinal apenas é preservado.
- **Cliente pode aceitar/recusar a remarcação?** MVP: não — salão decide, cliente é comunicada. Se discordar, cancela e reagenda.
