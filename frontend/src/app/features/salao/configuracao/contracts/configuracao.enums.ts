export const ABA_CONFIGURACAO = [
  'recebimento',
  'pagina',
  'dados',
  'regras',
] as const;
export type AbaConfiguracao = (typeof ABA_CONFIGURACAO)[number];
