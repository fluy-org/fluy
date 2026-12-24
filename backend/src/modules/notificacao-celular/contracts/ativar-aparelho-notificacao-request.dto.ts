import { ativarAparelhoNotificacaoSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class AtivarAparelhoNotificacaoRequestDto extends createZodDto(
  ativarAparelhoNotificacaoSchema,
) {}
