import type {
  DisponibilidadeSemanalResponseDto,
  OverrideDisponibilidadeResponseDto,
} from '@fluy/schema';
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

const DURACAO_PAUSA_MIN = 60;
const INICIO_ALMOCO_MIN = 12 * 60;

/** Abre uma pausa de uma hora no período: no almoço quando couber, senão no meio. */
export function dividirComPausa(
  janela: Pick<JanelaSemanalItem, 'hora_inicio' | 'hora_fim'>,
): Array<{ hora_inicio: string; hora_fim: string }> | null {
  const inicio = horaParaMinutos(janela.hora_inicio);
  const fim = horaParaMinutos(janela.hora_fim);

  if (fim - inicio < DURACAO_PAUSA_MIN + 60) {
    return null;
  }

  const almocoCabe =
    inicio < INICIO_ALMOCO_MIN && fim > INICIO_ALMOCO_MIN + DURACAO_PAUSA_MIN;
  const inicioPausa = almocoCabe
    ? INICIO_ALMOCO_MIN
    : Math.floor((inicio + fim - DURACAO_PAUSA_MIN) / 2 / 30) * 30;

  if (inicioPausa <= inicio) {
    return null;
  }

  return [
    { hora_inicio: janela.hora_inicio, hora_fim: minutosParaHora(inicioPausa) },
    {
      hora_inicio: minutosParaHora(inicioPausa + DURACAO_PAUSA_MIN),
      hora_fim: janela.hora_fim,
    },
  ];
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

export function obterDataHojeIso(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function adicionarDiasIso({
  data,
  dias,
}: {
  data: string;
  dias: number;
}): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  const resultado = new Date(Date.UTC(ano, mes - 1, dia + dias));
  const mesResultado = resultado.getUTCMonth() + 1;

  return `${String(resultado.getUTCFullYear()).padStart(4, '0')}-${String(
    mesResultado,
  ).padStart(2, '0')}-${String(resultado.getUTCDate()).padStart(2, '0')}`;
}

export function formatarDataDiaEspecial(data: string): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  const dataUtc = new Date(Date.UTC(ano, mes - 1, dia));
  const diaSemana = dataUtc.getUTCDay();
  const nomeCurto =
    DIAS_SEMANA.find((item) => item.valor === diaSemana)?.nomeCurto ?? '';
  const base = `${nomeCurto}, ${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`;

  return ano !== new Date().getFullYear() ? `${base}/${ano}` : base;
}

export function formatarResumoDiaEspecial(
  override: OverrideDisponibilidadeResponseDto,
): string {
  if (override.fechado) {
    return 'Fechado';
  }

  return override.janelas
    .map((janela) => `${janela.hora_inicio}–${janela.hora_fim}`)
    .join(', ');
}
