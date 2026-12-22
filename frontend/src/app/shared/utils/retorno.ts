export const PARAMETRO_RETORNO = 'retorno';

// Só aceita caminhos internos do painel: o valor vem da URL e não pode levar a
// pessoa para fora do app.
export function validarRetorno(
  valor: string | null | undefined,
): string | null {
  return valor && /^\/painel\/[\w-]+(?:\/[\w-]+)*(?:\?[\w=&-]*)?$/.test(valor)
    ? valor
    : null;
}
