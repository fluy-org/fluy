const CODIGO_VIOLACAO_UNICIDADE = '23505';

export function ehViolacaoUnicidade(
  error: unknown,
  constraintEsperada?: string | readonly string[],
): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const erro = error as {
    code?: unknown;
    constraint?: unknown;
    cause?: unknown;
  };

  if (erro.code !== CODIGO_VIOLACAO_UNICIDADE) {
    // O Drizzle envolve o erro do driver e preserva o original em `cause`.
    return erro.cause !== error
      ? ehViolacaoUnicidade(erro.cause, constraintEsperada)
      : false;
  }

  if (!constraintEsperada) {
    return true;
  }

  if (typeof erro.constraint !== 'string') {
    return false;
  }

  return Array.isArray(constraintEsperada)
    ? constraintEsperada.includes(erro.constraint)
    : erro.constraint === constraintEsperada;
}
