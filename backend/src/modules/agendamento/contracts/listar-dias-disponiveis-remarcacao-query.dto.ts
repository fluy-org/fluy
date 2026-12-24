import { listarDiasDisponiveisRemarcacaoQuerySchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class ListarDiasDisponiveisRemarcacaoQueryDto extends createZodDto(
  listarDiasDisponiveisRemarcacaoQuerySchema,
) {}
