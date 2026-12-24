export const ANTECEDENCIA_PROXIMO_ATENDIMENTO_MIN = [10, 30, 60, 120] as const;
export type AntecedenciaProximoAtendimentoMin =
  (typeof ANTECEDENCIA_PROXIMO_ATENDIMENTO_MIN)[number];
