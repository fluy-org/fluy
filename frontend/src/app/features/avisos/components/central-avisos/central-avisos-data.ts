import type { TipoAviso } from '@fluy/schema';

type AparenciaAviso = {
  icone: string;
  tom: 'marca' | 'sucesso' | 'alerta' | 'perigo';
};

export const APARENCIA_AVISO: Record<TipoAviso, AparenciaAviso> = {
  generico: { icone: 'notifications-outline', tom: 'marca' },
  agendamento_criado: { icone: 'calendar-outline', tom: 'marca' },
  agendamento_remarcado: { icone: 'swap-horizontal-outline', tom: 'alerta' },
  agendamento_cancelado: { icone: 'close-outline', tom: 'perigo' },
  novo_agendamento_salao: { icone: 'calendar-outline', tom: 'marca' },
  cancelamento_cliente_salao: { icone: 'close-outline', tom: 'perigo' },
  lembrete_vencido: { icone: 'alarm-outline', tom: 'alerta' },
  agendamento_pago_confirmado: { icone: 'cash-outline', tom: 'sucesso' },
  pagamento_apos_prazo: { icone: 'alert-outline', tom: 'alerta' },
};
