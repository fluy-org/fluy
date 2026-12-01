import type { ResumoAgendaResponseDto } from '@fluy/schema';
import type { GradeDoMes } from '@app/shared/contracts/calendario.types';

export const ROTULOS_DIAS_DA_SEMANA = [
  'Dom',
  'Seg',
  'Ter',
  'Qua',
  'Qui',
  'Sex',
  'Sáb',
] as const;

export function extrairMesDaData(data: string): string {
  return data.slice(0, 7);
}

export function adicionarMesesNoMes({
  mes,
  meses,
}: {
  mes: string;
  meses: number;
}): string {
  const { ano, numeroDoMes } = separarMes(mes);
  const resultado = new Date(Date.UTC(ano, numeroDoMes - 1 + meses, 1));
  const mesResultado = resultado.getUTCMonth() + 1;

  return `${resultado.getUTCFullYear().toString().padStart(4, '0')}-${mesResultado
    .toString()
    .padStart(2, '0')}`;
}

export function formatarMesPorExtenso(mes: string): string {
  const { ano, numeroDoMes } = separarMes(mes);

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(ano, numeroDoMes - 1, 1)));
}

export function gerarGradeDoMes({
  mes,
  contagens,
  diasDisponiveis,
  diasBloqueados,
  modoSalao = false,
  dataMinima,
}: {
  mes: string;
  contagens?: ResumoAgendaResponseDto['dias'];
  diasDisponiveis?: string[] | null;
  diasBloqueados?: string[] | null;
  modoSalao?: boolean;
  dataMinima?: string | null;
}): GradeDoMes {
  const diaDaSemanaInicial = calcularDiaDaSemanaInicial(mes);
  const totalPorData = new Map(
    contagens ? contagens.map(({ data, total }) => [data, total]) : [],
  );
  const setDisponiveis = diasDisponiveis ? new Set(diasDisponiveis) : null;
  const setBloqueados = diasBloqueados ? new Set(diasBloqueados) : null;

  // As células nulas do início empurram o dia 1 para a coluna certa; a grade
  // do template quebra a linha a cada sete, então o mês termina onde acaba.
  return Array.from(
    { length: diaDaSemanaInicial + contarDiasDoMes(mes) },
    (_, indice) => {
      const dia = indice - diaDaSemanaInicial + 1;

      if (dia < 1) {
        return null;
      }

      const data = montarData({ mes, dia });
      const bloqueadoPorDataMinima = Boolean(dataMinima && data < dataMinima);
      const bloqueadoPorOverride = setBloqueados ? setBloqueados.has(data) : false;
      const livre = setDisponiveis ? setDisponiveis.has(data) : false;

      let desabilitado = bloqueadoPorDataMinima || bloqueadoPorOverride;
      if (!desabilitado && !modoSalao && setDisponiveis) {
        desabilitado = !livre;
      }

      return {
        data,
        dia,
        total: totalPorData.get(data) ?? 0,
        livre,
        desabilitado,
      };
    },
  );
}

function separarMes(mes: string): { ano: number; numeroDoMes: number } {
  const [ano, numeroDoMes] = mes.split('-').map(Number);

  return { ano, numeroDoMes };
}

function montarData({ mes, dia }: { mes: string; dia: number }): string {
  return `${mes}-${dia.toString().padStart(2, '0')}`;
}

function contarDiasDoMes(mes: string): number {
  const { ano, numeroDoMes } = separarMes(mes);

  return new Date(Date.UTC(ano, numeroDoMes, 0)).getUTCDate();
}

function calcularDiaDaSemanaInicial(mes: string): number {
  const { ano, numeroDoMes } = separarMes(mes);

  return new Date(Date.UTC(ano, numeroDoMes - 1, 1)).getUTCDay();
}
