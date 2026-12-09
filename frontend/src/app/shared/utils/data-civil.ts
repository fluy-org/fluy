// `en-CA` formata como YYYY-MM-DD, que e o formato de data civil do contrato.
export function extrairDataCivil({
  instante,
  fusoHorario,
}: {
  instante: string;
  fusoHorario: string;
}): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fusoHorario }).format(
    new Date(instante),
  );
}

// A data civil do salao nao carrega instante; formatar com o fuso do
// dispositivo deslocaria o dia exibido.
export function formatarDataPorExtenso(data: string): string {
  const [ano, mes, dia] = data.split('-').map(Number);

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(new Date(Date.UTC(ano, mes - 1, dia)));
}

export function formatarDiaMesCivil(data: string): string {
  const [, mes, dia] = data.split('-');
  if (!mes || !dia) {
    return data;
  }

  return `${dia}/${mes}`;
}

export function formatarDataHoraCurta({
  instante,
  fusoHorario,
}: {
  instante: string;
  fusoHorario: string;
}): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: fusoHorario,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instante));

  const obter = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((p) => p.type === tipo)?.value ?? '';
  const diaSemana = obter('weekday').replace(/\.$/, '');
  const dia = obter('day');
  const mes = obter('month');
  const hora = obter('hour');
  const minuto = obter('minute');

  return `${diaSemana}, ${dia}/${mes} às ${hora}:${minuto}`;
}
