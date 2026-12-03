import { reconhecerTodosAvisosResponseSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class ReconhecerTodosAvisosResponseDto extends createZodDto(
  reconhecerTodosAvisosResponseSchema,
) {}
