import type { z } from 'zod';
import type {
  atualizarSalaoSchema,
  criarSalaoSchema,
  salaoPublicoResponseSchema,
  salaoResponseSchema,
  salaoSetupResponseSchema,
  subdominioIndisponivelSchema,
} from './salao.schema.js';

export type CriarSalaoDto = z.infer<typeof criarSalaoSchema>;
export type AtualizarSalaoDto = z.infer<typeof atualizarSalaoSchema>;
export type SalaoResponseDto = z.infer<typeof salaoResponseSchema>;
export type SalaoPublicoResponseDto = z.infer<
  typeof salaoPublicoResponseSchema
>;
export type SubdominioIndisponivelDto = z.infer<
  typeof subdominioIndisponivelSchema
>;
export type SalaoSetupResponseDto = z.infer<typeof salaoSetupResponseSchema>;
