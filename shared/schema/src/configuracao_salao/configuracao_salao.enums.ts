export const TIPO_CHAVE_PIX = [
  'cpf',
  'cnpj',
  'email',
  'telefone',
  'aleatoria',
] as const;
export type TipoChavePix = (typeof TIPO_CHAVE_PIX)[number];

export const MODALIDADE_COBRANCA_ONLINE = [
  'sinal',
  'total',
  'cliente_escolhe',
] as const;
export type ModalidadeCobrancaOnline =
  (typeof MODALIDADE_COBRANCA_ONLINE)[number];

export const FORMA_PAGAMENTO_OFFLINE = [
  'no_salao',
  'whatsapp',
  'ambos',
] as const;
export type FormaPagamentoOffline = (typeof FORMA_PAGAMENTO_OFFLINE)[number];
