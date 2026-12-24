import type { SituacaoNotificacoes } from './notificacoes-celular.enums';

export type ConteudoSituacao = {
  icone: string;
  tom: 'marca' | 'sucesso' | 'alerta';
  titulo: string;
  texto: string;
};

export type ConteudoPorSituacao = Record<
  SituacaoNotificacoes,
  ConteudoSituacao
>;

export type AtivacaoAparelho = {
  usuarioId: string;
  endereco: string;
};
