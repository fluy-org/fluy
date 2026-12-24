// O erro do SDK de push carrega o endereço do aparelho, e o do Drizzle carrega
// os parâmetros da query. Só status, código e nome podem ir ao log.
export function descreverErro(erro: unknown): string {
  if (typeof erro !== 'object' || erro === null) {
    return 'erro desconhecido';
  }

  const { statusCode, code, cause, name } = erro as {
    statusCode?: unknown;
    code?: unknown;
    cause?: { code?: unknown } | null;
    name?: unknown;
  };

  if (typeof statusCode === 'number') {
    return `status ${statusCode}`;
  }

  const codigo = code ?? cause?.code;

  if (typeof codigo === 'string') {
    return `código ${codigo}`;
  }

  return typeof name === 'string' ? name : 'erro desconhecido';
}
