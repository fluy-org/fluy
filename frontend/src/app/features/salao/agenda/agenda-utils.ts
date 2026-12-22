import {
  normalizarWhatsappInternacional,
  type AgendamentoAgendaResponseDto,
  type AgendamentoDetalheResponseDto,
} from '@fluy/schema';
import { formatarDataHoraCurta } from '@app/shared/utils/data-civil';
import { gerarUrlWhatsapp } from '@app/shared/utils/salao-utils';
import { ESTADOS_ENCERRADOS } from './agenda-data';
import type { AlteracaoParaAvisar, GruposDaAgenda } from './contracts';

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

export function gerarUrlAvisoAlteracao({
  agendamento,
  alteracao,
  nomeSalao,
}: {
  agendamento: AgendamentoDetalheResponseDto;
  alteracao: AlteracaoParaAvisar;
  nomeSalao: string | null;
}): string | null {
  const primeiroNome = agendamento.cliente.nome.trim().split(/\s+/)[0];
  const horario = formatarDataHoraCurta({
    instante: agendamento.inicio_em,
    fusoHorario: agendamento.fuso_horario,
  });
  const procedimento = agendamento.procedimento.nome;
  const apresentacao = `Olá, ${primeiroNome}! ${nomeSalao ? `Aqui é do salão ${nomeSalao}.` : 'Aqui é do salão.'}`;
  const mensagem =
    alteracao === 'remarcado'
      ? `${apresentacao} Seu horário de ${procedimento} foi remarcado para ${horario}. Se não puder, me avise por aqui.`
      : `${apresentacao} Seu horário de ${procedimento} (${horario}) foi cancelado. Se quiser marcar outro, me responda por aqui.`;

  return gerarUrlWhatsapp({
    numero: normalizarWhatsappInternacional(agendamento.cliente.whatsapp),
    mensagem,
  });
}
