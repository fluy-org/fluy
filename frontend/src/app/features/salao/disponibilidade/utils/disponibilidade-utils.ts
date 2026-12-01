import type { DisponibilidadeSemanalResponseDto } from '@fluy/schema';
import type { z } from 'zod';
import { DIAS_SEMANA } from '@app/features/salao/disponibilidade/disponibilidade.data';

type JanelaSemanalItem = DisponibilidadeSemanalResponseDto['janelas'][number];

function horaParaMinutos(hora: string): number {
  const [horasTexto, minutosTexto] = hora.split(':');
  const horas = Number(horasTexto);
  const minutos = Number(minutosTexto);

  if (Number.isNaN(horas) || Number.isNaN(minutos)) {
    return 0;
  }

  return horas * 60 + minutos;
}

function minutosParaHora(totalMinutos: number): string {
  const limitado = Math.max(0, Math.min(23 * 60 + 59, totalMinutos));
  const horas = Math.floor(limitado / 60);
  const minutos = limitado % 60;

  return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

/** Calcula um novo intervalo após o último período do dia para evitar sobreposição automática. */
export function calcularProximoIntervalo(
  janelasExistentes: Array<Pick<JanelaSemanalItem, 'hora_inicio' | 'hora_fim'>>,
): { hora_inicio: string; hora_fim: string } | null {
  if (janelasExistentes.length === 0) {
    return { hora_inicio: '09:00', hora_fim: '18:00' };
  }

  const maiorFimMinutos = Math.max(
    ...janelasExistentes.map((janela) => horaParaMinutos(janela.hora_fim)),
  );
  const limiteDia = 23 * 60 + 59;

  if (maiorFimMinutos >= limiteDia) {
    return null;
  }

  const inicioMinutos =
    maiorFimMinutos + 60 < limiteDia ? maiorFimMinutos + 60 : maiorFimMinutos;

  let fimMinutos = 18 * 60;
  if (inicioMinutos >= 18 * 60) {
    fimMinutos =
      inicioMinutos < 22 * 60
        ? Math.min(inicioMinutos + 180, 22 * 60)
        : Math.min(inicioMinutos + 60, limiteDia);
  }

  return {
    hora_inicio: minutosParaHora(inicioMinutos),
    hora_fim: minutosParaHora(Math.max(inicioMinutos + 1, fimMinutos)),
  };
}

export function serializarJanelas(janelas: JanelaSemanalItem[]): string {
  const ordenadas = [...janelas].sort((a, b) => {
    if (a.dia_semana !== b.dia_semana) {
      return a.dia_semana - b.dia_semana;
    }

    const compInicio = a.hora_inicio.localeCompare(b.hora_inicio);
    return compInicio !== 0 ? compInicio : a.hora_fim.localeCompare(b.hora_fim);
  });

  return JSON.stringify(ordenadas);
}

export function formatarListaDias(dias: number[]): string {
  const nomes = dias
    .slice()
    .sort((a, b) => a - b)
    .map(
      (valor) =>
        DIAS_SEMANA.find((dia) => dia.valor === valor)?.nomeCurto ?? '',
    )
    .filter(Boolean);

  if (nomes.length === 0) {
    return '';
  }

  if (nomes.length === 1) {
    return nomes[0];
  }

  if (nomes.length === 2) {
    return `${nomes[0]} e ${nomes[1]}`;
  }

  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

export function extrairDiasComErro({
  issues,
  janelas,
}: {
  issues: z.core.$ZodIssue[];
  janelas: JanelaSemanalItem[];
}): number[] {
  const dias = new Set<number>();

  for (const issue of issues) {
    if (issue.path[0] === 'janelas' && typeof issue.path[1] === 'number') {
      const janela = janelas[issue.path[1]];
      if (janela) {
        dias.add(janela.dia_semana);
      }
    }
  }

  return Array.from(dias);
}
