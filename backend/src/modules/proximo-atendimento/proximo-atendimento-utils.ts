import type { ConteudoNotificacaoCelular } from '@/modules/notificacao-celular/contracts';
import type { MontarConteudoProximoAtendimentoInput } from '@/modules/proximo-atendimento/contracts';
import { utcParaDataHoraCivil } from '@/shared/horario-salao/horario-salao.utils';

const MINUTO_EM_MS = 60_000;

export function montarConteudoProximoAtendimento({
  envio,
  agora,
}: MontarConteudoProximoAtendimentoInput): ConteudoNotificacaoCelular {
  const restanteMs = envio.inicioEm.getTime() - agora.getTime();
  const { fusoHorario } = envio;
  const inicio = utcParaDataHoraCivil({
    dataHora: envio.inicioEm,
    fusoHorario,
  });
  const hoje = utcParaDataHoraCivil({ dataHora: agora, fusoHorario });
  // A maior antecedência é de 2 horas: outro dia civil só pode ser o seguinte.
  const dia = inicio.data === hoje.data ? '' : 'amanhã ';

  return {
    titulo: 'Próximo atendimento',
    mensagem: `${envio.procedimento.nome} com ${envio.cliente.nome} ${dia}às ${inicio.hora}, em ${descreverTempoRestante(restanteMs)}`,
    rota: `/painel/agenda/${envio.agendamentoId}`,
    marcador: `proximo-atendimento-${envio.agendamentoId}`,
    validadeSegundos: Math.max(1, Math.floor(restanteMs / 1000)),
  };
}

// Arredonda para cima: a rotina roda alguns milissegundos depois do minuto
// cheio, e "em 29 minutos" contrariaria os 30 escolhidos.
export function descreverTempoRestante(restanteMs: number): string {
  const totalMinutos = Math.max(1, Math.ceil(restanteMs / MINUTO_EM_MS));
  const horas = Math.floor(totalMinutos / 60);
  const minutos = totalMinutos % 60;
  const partes: string[] = [];

  if (horas > 0) {
    partes.push(`${horas} ${horas === 1 ? 'hora' : 'horas'}`);
  }

  if (minutos > 0) {
    partes.push(`${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`);
  }

  return partes.join(' e ');
}
