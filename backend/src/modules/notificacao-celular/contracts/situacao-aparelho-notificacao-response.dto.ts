import { situacaoAparelhoNotificacaoResponseSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class SituacaoAparelhoNotificacaoResponseDto extends createZodDto(
  situacaoAparelhoNotificacaoResponseSchema,
) {}
