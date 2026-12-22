import type { SalaoSetupResponseDto } from '@fluy/schema';

export function listarPendenciasOperacao(
  setup: SalaoSetupResponseDto,
): string[] {
  return [
    ...(setup.tem_procedimento_ativo ? [] : ['cadastrar um procedimento']),
    ...(setup.tem_disponibilidade ? [] : ['definir seus dias e horários']),
  ];
}

export function montarTextoPendencias(pendencias: string[]): string {
  return pendencias.length > 0 ? `Falta ${pendencias.join(' e ')}.` : '';
}
