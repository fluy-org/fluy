import type { z } from 'zod';
import type {
  atualizarPreferenciasNotificacaoSchema,
  notificacaoCelularResponseSchema,
  preferenciasNotificacaoResponseSchema,
} from './preferencia_notificacao.schema.js';

export type AtualizarPreferenciasNotificacaoDto = z.infer<
  typeof atualizarPreferenciasNotificacaoSchema
>;
export type PreferenciasNotificacaoResponseDto = z.infer<
  typeof preferenciasNotificacaoResponseSchema
>;
export type NotificacaoCelularResponseDto = z.infer<
  typeof notificacaoCelularResponseSchema
>;
