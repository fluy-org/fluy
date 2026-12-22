import type { AgendamentoAgendaResponseDto } from '@fluy/schema';

export type {
  DiaDaGrade,
  GradeDoMes,
} from '@app/shared/contracts/calendario.types';

export type GruposDaAgenda = {
  ativos: AgendamentoAgendaResponseDto[];
  encerrados: AgendamentoAgendaResponseDto[];
};

export type AlteracaoParaAvisar = 'remarcado' | 'cancelado';
