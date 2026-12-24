import { notificacaoCelularResponseSchema } from '@fluy/schema';
import { createZodDto } from 'nestjs-zod';

export class NotificacaoCelularResponseDto extends createZodDto(
  notificacaoCelularResponseSchema,
) {}
