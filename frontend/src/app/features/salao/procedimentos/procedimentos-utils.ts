import type { ProcedimentoResponseDto } from '@fluy/schema';

export function obterUltimoSinal(
  procedimentos: ReadonlyArray<ProcedimentoResponseDto>,
): Pick<ProcedimentoResponseDto, 'tipo_sinal' | 'valor_sinal'> | null {
  // Procedimento gratuito nunca tem sinal, então não revela a preferência.
  const maisRecente = procedimentos
    .filter((procedimento) => procedimento.preco > 0)
    .reduce<ProcedimentoResponseDto | null>(
      (recente, atual) =>
        !recente || Date.parse(atual.criado_em) > Date.parse(recente.criado_em)
          ? atual
          : recente,
      null,
    );

  return (
    maisRecente && {
      tipo_sinal: maisRecente.tipo_sinal,
      valor_sinal: maisRecente.valor_sinal,
    }
  );
}
