import type { AgendamentoAgendaResponseDto } from '@fluy/schema';
import { ESTADOS_ENCERRADOS } from './agenda-data';
import type { GruposDaAgenda } from './contracts';

export {
  adicionarMesesNoMes,
  extrairMesDaData,
  formatarMesPorExtenso,
  gerarGradeDoMes,
} from '@app/shared/utils/calendario';

export function adicionarDiasNaData({
  data,
  dias,
}: {
  data: string;
  dias: number;
}): string {
  const [ano, mes, dia] = data.split('-').map(Number);

  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

export function calcularIntervaloDoMes(mes: string): {
  dataInicio: string;
  dataFim: string;
} {
  const [ano, numeroDoMes] = mes.split('-').map(Number);
  const totalDias = new Date(Date.UTC(ano, numeroDoMes, 0)).getUTCDate();

  return {
    dataInicio: `${mes}-01`,
    dataFim: `${mes}-${totalDias.toString().padStart(2, '0')}`,
  };
}

export function agruparPorEncerramento(
  agendamentos: AgendamentoAgendaResponseDto[],
): GruposDaAgenda {
  return {
    ativos: agendamentos.filter(
      (agendamento) => !ESTADOS_ENCERRADOS.includes(agendamento.estado),
    ),
    encerrados: agendamentos.filter((agendamento) =>
      ESTADOS_ENCERRADOS.includes(agendamento.estado),
    ),
  };
}
