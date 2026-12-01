import { z } from 'zod';

const NOMES_DIAS_SEMANA = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

const HORA_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const HORA_SCHEMA = z
  .string()
  .regex(
    HORA_REGEX,
    'Informe um horário válido no formato HH:mm.',
  );

function obterNomeDia(diaSemana: number): string {
  return NOMES_DIAS_SEMANA[diaSemana] ?? 'dia selecionado';
}

const janelaSemanalSchema = z
  .object({
    dia_semana: z
      .number()
      .int('Informe um dia da semana válido.')
      .min(0, 'Informe um dia da semana válido.')
      .max(6, 'Informe um dia da semana válido.'),
    hora_inicio: HORA_SCHEMA,
    hora_fim: HORA_SCHEMA,
  })
  .superRefine((janela, contexto) => {
    if (
      HORA_REGEX.test(janela.hora_inicio) &&
      HORA_REGEX.test(janela.hora_fim) &&
      janela.hora_inicio >= janela.hora_fim
    ) {
      contexto.addIssue({
        code: 'custom',
        path: ['hora_fim'],
        message: `Em ${obterNomeDia(janela.dia_semana)}, o horário de início deve ser anterior ao horário de fim.`,
      });
    }
  });

const janelasSemanaisSchema = z.array(janelaSemanalSchema);

export const atualizarDisponibilidadeSemanalSchema = z
  .object({ janelas: janelasSemanaisSchema })
  .superRefine(({ janelas }, contexto) => {
    for (let diaSemana = 0; diaSemana <= 6; diaSemana += 1) {
      const janelasDoDia = janelas
        .map((janela, indice) => ({ ...janela, indice }))
        .filter((janela) => janela.dia_semana === diaSemana);
      validarSobreposicao({
        contexto,
        janelas: janelasDoDia,
        mensagem: `Em ${obterNomeDia(diaSemana)}, os horários se sobrepõem.`,
      });
    }
  })
  .meta({ id: 'AtualizarDisponibilidadeSemanal' });

export const disponibilidadeSemanalResponseSchema = z
  .object({ janelas: janelasSemanaisSchema })
  .meta({ id: 'DisponibilidadeSemanalResponse' });

function validarSobreposicao({
  contexto,
  janelas,
  mensagem,
}: {
  contexto: z.RefinementCtx;
  janelas: Array<{ indice: number; hora_inicio: string; hora_fim: string }>;
  mensagem: string;
}) {
  const janelasOrdenadas = [...janelas].sort((primeira, segunda) =>
    primeira.hora_inicio.localeCompare(segunda.hora_inicio),
  );
  let maiorHoraFim: string | undefined;

  for (const janela of janelasOrdenadas) {
    if (maiorHoraFim && janela.hora_inicio < maiorHoraFim) {
      contexto.addIssue({
        code: 'custom',
        path: ['janelas', janela.indice],
        message: mensagem,
      });
      return;
    }

    if (!maiorHoraFim || janela.hora_fim > maiorHoraFim) {
      maiorHoraFim = janela.hora_fim;
    }
  }
}
