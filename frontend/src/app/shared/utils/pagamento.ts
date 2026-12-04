import type {
  MetodoPagamentoGateway,
  MetodoPagamentoManual,
  OrigemPagamento,
} from '@fluy/schema';

export type MetodoPagamento = MetodoPagamentoManual | MetodoPagamentoGateway;

export const ROTULO_METODO_PAGAMENTO_MANUAL: Record<
  MetodoPagamentoManual,
  string
> = {
  dinheiro: 'Dinheiro',
  pix_pessoal: 'Pix',
  cartao_maquina: 'Cartão na maquininha',
  outro: 'Outro',
};

export const ROTULO_METODO_PAGAMENTO: Record<MetodoPagamento, string> = {
  ...ROTULO_METODO_PAGAMENTO_MANUAL,
  pix: 'Pix',
  cartao: 'Cartão',
};

export const ROTULO_ORIGEM_PAGAMENTO: Record<OrigemPagamento, string> = {
  manual: 'Registrado por você',
  gateway: 'Pago pelo app',
};
