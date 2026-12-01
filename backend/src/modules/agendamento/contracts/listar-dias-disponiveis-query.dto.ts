import { listarDiasDisponiveisQuerySchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class ListarDiasDisponiveisQueryDto extends createZodDto(
  listarDiasDisponiveisQuerySchema,
) {}
