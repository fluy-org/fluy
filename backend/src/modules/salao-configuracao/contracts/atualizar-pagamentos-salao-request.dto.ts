import { atualizarPagamentosSalaoSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class AtualizarPagamentosSalaoRequestDto extends createZodDto(
  atualizarPagamentosSalaoSchema,
) {}
