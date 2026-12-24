import type { z } from 'zod';
import type {
  ativarAparelhoNotificacaoSchema,
  identificarAparelhoNotificacaoSchema,
  situacaoAparelhoNotificacaoResponseSchema,
} from './aparelho_notificacao.schema.js';

export type IdentificarAparelhoNotificacaoDto = z.infer<
  typeof identificarAparelhoNotificacaoSchema
>;
export type AtivarAparelhoNotificacaoDto = z.infer<
  typeof ativarAparelhoNotificacaoSchema
>;
export type SituacaoAparelhoNotificacaoResponseDto = z.infer<
  typeof situacaoAparelhoNotificacaoResponseSchema
>;
