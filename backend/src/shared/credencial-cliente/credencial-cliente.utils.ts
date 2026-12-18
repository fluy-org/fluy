import { BadRequestException } from '@nestjs/common';
import { credencialClienteSchema } from '@fluy/schema';

// A credencial vai no cabeçalho para não ficar registrada em URLs. A query
// continua aceita como alternativa para quem ainda a envia.
export function exigirCredencialCliente({
  cabecalho,
  query,
}: {
  cabecalho?: string;
  query?: string;
}): string {
  const resultado = credencialClienteSchema.safeParse(cabecalho || query);

  if (!resultado.success) {
    throw new BadRequestException(
      'Informe uma credencial de dispositivo válida.',
    );
  }

  return resultado.data;
}
