import type {
  NotificacaoCelularResponseDto,
  PreferenciasNotificacaoResponseDto,
  SituacaoAparelhoNotificacaoResponseDto,
} from '@fluy/schema';
import type {
  NotificacaoCelularResultado,
  PreferenciasNotificacao,
} from '@/modules/notificacao-celular/contracts';

export function toPreferenciasNotificacaoResponse(
  preferencias: PreferenciasNotificacao,
): PreferenciasNotificacaoResponseDto {
  return {
    novos_agendamentos: preferencias.novos_agendamentos,
    cancelamentos: preferencias.cancelamentos,
    proximo_atendimento: preferencias.proximo_atendimento,
    antecedencia_min: preferencias.antecedencia_min,
    lembretes_do_dia: preferencias.lembretes_do_dia,
  };
}

export function toNotificacaoCelularResponse({
  chavePublica,
  preferencias,
}: NotificacaoCelularResultado): NotificacaoCelularResponseDto {
  return {
    chave_publica: chavePublica,
    preferencias: toPreferenciasNotificacaoResponse(preferencias),
  };
}

export function toSituacaoAparelhoNotificacaoResponse(
  ativo: boolean,
): SituacaoAparelhoNotificacaoResponseDto {
  return { ativo };
}
