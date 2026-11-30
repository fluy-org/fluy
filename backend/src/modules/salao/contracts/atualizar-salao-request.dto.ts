import { atualizarSalaoSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class AtualizarSalaoRequestDto extends createZodDto(
  atualizarSalaoSchema,
) {}
