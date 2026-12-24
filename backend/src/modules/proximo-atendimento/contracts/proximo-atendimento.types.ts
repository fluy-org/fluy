export type ReservarEnviosInput = {
  agora: Date;
  limite: number;
};

export type EnvioProximoAtendimentoReservado = {
  salaoId: string;
  usuarioSalaoId: string;
  agendamentoId: string;
  inicioEm: Date;
  fusoHorario: string;
  cliente: { nome: string };
  procedimento: { nome: string };
};

export type MontarConteudoProximoAtendimentoInput = {
  envio: EnvioProximoAtendimentoReservado;
  agora: Date;
};
