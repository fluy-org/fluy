import { preferenciasNotificacaoResponseSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class PreferenciasNotificacaoResponseDto extends createZodDto(
  preferenciasNotificacaoResponseSchema,
) {}
