import { atualizarPreferenciasNotificacaoSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class AtualizarPreferenciasNotificacaoRequestDto extends createZodDto(
  atualizarPreferenciasNotificacaoSchema,
) {}
