import type {
  PreferenciasNotificacaoResponseDto,
  TipoAviso,
} from '@fluy/schema';

export const TAMANHO_PAGINA_AVISOS = 20;

export const VALIDADE_NOTIFICACAO_AVISO_SEGUNDOS = 24 * 60 * 60;

// Todo tipo precisa de uma decisão explícita: sem ela o projeto não compila, e
// um valor desconhecido vindo do banco não é enviado.
export const OPCAO_NOTIFICACAO_POR_TIPO_AVISO: Record<
  TipoAviso,
  keyof PreferenciasNotificacaoResponseDto | 'sempre' | 'nunca'
> = {
  generico: 'nunca',
  agendamento_criado: 'nunca',
  agendamento_remarcado: 'nunca',
  agendamento_cancelado: 'nunca',
  novo_agendamento_salao: 'novos_agendamentos',
  // A reserva paga pelo site só chega ao salão por este aviso.
  agendamento_pago_confirmado: 'novos_agendamentos',
  cancelamento_cliente_salao: 'cancelamentos',
  lembrete_vencido: 'lembretes_do_dia',
  // Pede uma ação do salão envolvendo dinheiro.
  pagamento_apos_prazo: 'sempre',
};
