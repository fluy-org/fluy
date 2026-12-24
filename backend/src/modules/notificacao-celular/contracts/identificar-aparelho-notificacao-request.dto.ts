import { identificarAparelhoNotificacaoSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class IdentificarAparelhoNotificacaoRequestDto extends createZodDto(
  identificarAparelhoNotificacaoSchema,
) {}
