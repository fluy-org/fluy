export const SITUACOES_NOTIFICACOES = [
  'desativado',
  'ativo',
  'negado',
  'sem-suporte',
  'iphone-sem-instalar',
  'indisponivel',
  'nao-pronto',
] as const;
export type SituacaoNotificacoes = (typeof SITUACOES_NOTIFICACOES)[number];

export const PLATAFORMAS_CELULAR = ['android', 'iphone'] as const;
export type PlataformaCelular = (typeof PLATAFORMAS_CELULAR)[number];

export const RESULTADOS_ATIVACAO = [
  'ativo',
  'negado',
  'sem-resposta',
  'nao-pronto',
] as const;
export type ResultadoAtivacao = (typeof RESULTADOS_ATIVACAO)[number];
