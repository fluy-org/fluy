import { clienteDuplicadoSchema, type ClienteDuplicadoDto } from '@fluy/schema';
import { ApiError } from '@app/core/errors/api-error';

export function extrairClienteDuplicado(
  error: unknown,
): ClienteDuplicadoDto | null {
  if (!(error instanceof ApiError) || error.status !== 409) {
    return null;
  }

  if (typeof error.body !== 'object' || error.body === null) {
    return null;
  }

  const { cliente } = error.body as { cliente?: unknown };
  const resultado = clienteDuplicadoSchema.safeParse(cliente);

  return resultado.success ? resultado.data : null;
}
