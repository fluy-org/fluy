import { pagamentosSalaoResponseSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class PagamentosSalaoResponseDto extends createZodDto(
  pagamentosSalaoResponseSchema,
) {}
