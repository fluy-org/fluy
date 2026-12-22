import type {
  ModalidadeCobrancaOnline,
  ModalidadePagamentoGateway,
} from '@fluy/schema';

export type ConfiguracaoPixVerificacao = {
  pix_chave: string | null;
  pix_tipo_chave: string | null;
  pix_nome_recebedor: string | null;
  pix_atualizado_em: Date | null;
};

export type ConfiguracaoPagamentoAvaliacao = ConfiguracaoPixVerificacao & {
  receber_pelo_site: boolean;
  modalidade_cobranca_online: ModalidadeCobrancaOnline;
  pagamento_online_obrigatorio: boolean;
};

export type RegraPagamentoResultado = {
  permiteOnline: boolean;
  exigeOnline: boolean;
  modalidadesAceitas: ModalidadePagamentoGateway[];
};

export function temPixCompleto(
  configuracao: ConfiguracaoPixVerificacao | null | undefined,
): boolean {
  return Boolean(
    configuracao?.pix_chave &&
      configuracao.pix_tipo_chave &&
      configuracao.pix_nome_recebedor &&
      configuracao.pix_atualizado_em,
  );
}

export function avaliarPagamentoOnlineDisponivel({
  configuracao,
  provedorAtivo,
}: {
  configuracao:
    | (ConfiguracaoPixVerificacao & { receber_pelo_site: boolean })
    | null
    | undefined;
  provedorAtivo: boolean;
}): boolean {
  return (
    provedorAtivo &&
    Boolean(configuracao?.receber_pelo_site) &&
    temPixCompleto(configuracao)
  );
}

export function avaliarRegraPagamento({
  preco,
  valorSinal,
  pagamentoOnlineDisponivel,
  modalidadeCobrancaOnline,
  pagamentoOnlineObrigatorio,
}: {
  preco: number;
  valorSinal: number;
  pagamentoOnlineDisponivel: boolean;
  modalidadeCobrancaOnline: ModalidadeCobrancaOnline;
  pagamentoOnlineObrigatorio: boolean;
}): RegraPagamentoResultado {
  if (preco <= 0 || !pagamentoOnlineDisponivel) {
    return {
      permiteOnline: false,
      exigeOnline: false,
      modalidadesAceitas: [],
    };
  }

  let modalidadesAceitas: ModalidadePagamentoGateway[] = [];

  if (modalidadeCobrancaOnline === 'sinal') {
    modalidadesAceitas = valorSinal > 0 ? ['sinal'] : [];
  } else if (modalidadeCobrancaOnline === 'total') {
    modalidadesAceitas = ['total'];
  } else {
    modalidadesAceitas =
      valorSinal > 0 && valorSinal < preco ? ['sinal', 'total'] : ['total'];
  }

  const permiteOnline = modalidadesAceitas.length > 0;

  return {
    permiteOnline,
    exigeOnline: permiteOnline && pagamentoOnlineObrigatorio,
    modalidadesAceitas,
  };
}
