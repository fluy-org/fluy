import type { z } from 'zod';
import type {
  agendaDiaResponseSchema,
  agendamentoAgendaResponseSchema,
  agendamentoDetalheResponseSchema,
  agendamentoPublicoDetalheResponseSchema,
  agendamentoResponseSchema,
  avaliacaoHorarioAgendamentoResponseSchema,
  avaliarHorarioAgendamentoQuerySchema,
  avaliarHorarioRemarcacaoQuerySchema,
  cancelarAgendamentoSchema,
  cancelarAgendamentoPublicoSchema,
  concluirAgendamentoSchema,
  criarAgendamentoSchema,
  criarAgendamentoPublicoSchema,
  desfechoAgendamentoSchema,
  horariosLivresResponseSchema,
  listarDiasDisponiveisQuerySchema,
  listarDiasDisponiveisPublicosQuerySchema,
  listarDiasDisponiveisRemarcacaoQuerySchema,
  diasDisponiveisResponseSchema,
  consultarAgendamentoPublicoQuerySchema,
  listarAgendaDiaQuerySchema,
  listarAgendamentosPublicosQuerySchema,
  listarHorariosLivresQuerySchema,
  listarHorariosLivresPublicosQuerySchema,
  listarHorariosLivresRemarcacaoQuerySchema,
  listarResumoAgendaQuerySchema,
  remarcarAgendamentoSchema,
  resumoAgendaResponseSchema,
} from './agendamento.schema.js';

export type ListarHorariosLivresQueryDto = z.infer<
  typeof listarHorariosLivresQuerySchema
>;
export type ListarHorariosLivresPublicosQueryDto = z.infer<
  typeof listarHorariosLivresPublicosQuerySchema
>;
export type AvaliarHorarioAgendamentoQueryDto = z.infer<
  typeof avaliarHorarioAgendamentoQuerySchema
>;
export type CriarAgendamentoDto = z.infer<typeof criarAgendamentoSchema>;
export type CriarAgendamentoPublicoDto = z.infer<
  typeof criarAgendamentoPublicoSchema
>;
export type ConcluirAgendamentoDto = z.infer<typeof concluirAgendamentoSchema>;
export type CancelarAgendamentoDto = z.infer<typeof cancelarAgendamentoSchema>;
export type CancelarAgendamentoPublicoDto = z.infer<
  typeof cancelarAgendamentoPublicoSchema
>;
export type ConsultarAgendamentoPublicoQueryDto = z.infer<
  typeof consultarAgendamentoPublicoQuerySchema
>;
export type ListarAgendamentosPublicosQueryDto = z.infer<
  typeof listarAgendamentosPublicosQuerySchema
>;
export type RemarcarAgendamentoDto = z.infer<typeof remarcarAgendamentoSchema>;
export type ListarHorariosLivresRemarcacaoQueryDto = z.infer<
  typeof listarHorariosLivresRemarcacaoQuerySchema
>;
export type AvaliarHorarioRemarcacaoQueryDto = z.infer<
  typeof avaliarHorarioRemarcacaoQuerySchema
>;
export type HorariosLivresResponseDto = z.infer<
  typeof horariosLivresResponseSchema
>;
export type ListarDiasDisponiveisQueryDto = z.infer<
  typeof listarDiasDisponiveisQuerySchema
>;
export type ListarDiasDisponiveisPublicosQueryDto = z.infer<
  typeof listarDiasDisponiveisPublicosQuerySchema
>;
export type ListarDiasDisponiveisRemarcacaoQueryDto = z.infer<
  typeof listarDiasDisponiveisRemarcacaoQuerySchema
>;
export type DiasDisponiveisResponseDto = z.infer<
  typeof diasDisponiveisResponseSchema
>;
export type AvaliacaoHorarioAgendamentoResponseDto = z.infer<
  typeof avaliacaoHorarioAgendamentoResponseSchema
>;
export type AgendamentoResponseDto = z.infer<
  typeof agendamentoResponseSchema
>;
export type ListarAgendaDiaQueryDto = z.infer<
  typeof listarAgendaDiaQuerySchema
>;
export type AgendamentoAgendaResponseDto = z.infer<
  typeof agendamentoAgendaResponseSchema
>;
export type AgendaDiaResponseDto = z.infer<typeof agendaDiaResponseSchema>;
export type DesfechoAgendamentoDto = z.infer<typeof desfechoAgendamentoSchema>;
export type AgendamentoDetalheResponseDto = z.infer<
  typeof agendamentoDetalheResponseSchema
>;
export type AgendamentoPublicoDetalheResponseDto = z.infer<
  typeof agendamentoPublicoDetalheResponseSchema
>;
export type ListarResumoAgendaQueryDto = z.infer<
  typeof listarResumoAgendaQuerySchema
>;
export type ResumoAgendaResponseDto = z.infer<
  typeof resumoAgendaResponseSchema
>;
