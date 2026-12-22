import {
  avaliarPagamentoOnlineDisponivel,
  avaliarRegraPagamento,
} from '@/modules/salao-configuracao/pagamento-regra.utils';

describe('pagamento-regra.utils', () => {
  const pixCompleto = {
    pix_chave: 'salao@example.com',
    pix_tipo_chave: 'email',
    pix_nome_recebedor: 'Salão A',
    pix_atualizado_em: new Date('2026-01-01T00:00:00.000Z'),
  };

  it('calcula pagamento_online_disponivel exigindo provedor, switch ativo e Pix completo', () => {
    expect(
      avaliarPagamentoOnlineDisponivel({
        configuracao: { ...pixCompleto, receber_pelo_site: true },
        provedorAtivo: true,
      }),
    ).toBe(true);
    expect(
      avaliarPagamentoOnlineDisponivel({
        configuracao: { ...pixCompleto, receber_pelo_site: false },
        provedorAtivo: true,
      }),
    ).toBe(false);
    expect(
      avaliarPagamentoOnlineDisponivel({
        configuracao: { ...pixCompleto, receber_pelo_site: true },
        provedorAtivo: false,
      }),
    ).toBe(false);
  });

  it('cobre a matriz de modalidades de cobrança', () => {
    expect(
      avaliarRegraPagamento({
        preco: 0,
        valorSinal: 0,
        pagamentoOnlineDisponivel: true,
        modalidadeCobrancaOnline: 'total',
        pagamentoOnlineObrigatorio: true,
      }),
    ).toEqual({
      permiteOnline: false,
      exigeOnline: false,
      modalidadesAceitas: [],
    });

    expect(
      avaliarRegraPagamento({
        preco: 100,
        valorSinal: 0,
        pagamentoOnlineDisponivel: true,
        modalidadeCobrancaOnline: 'sinal',
        pagamentoOnlineObrigatorio: true,
      }),
    ).toEqual({
      permiteOnline: false,
      exigeOnline: false,
      modalidadesAceitas: [],
    });

    expect(
      avaliarRegraPagamento({
        preco: 100,
        valorSinal: 30,
        pagamentoOnlineDisponivel: true,
        modalidadeCobrancaOnline: 'sinal',
        pagamentoOnlineObrigatorio: false,
      }),
    ).toEqual({
      permiteOnline: true,
      exigeOnline: false,
      modalidadesAceitas: ['sinal'],
    });

    expect(
      avaliarRegraPagamento({
        preco: 100,
        valorSinal: 0,
        pagamentoOnlineDisponivel: true,
        modalidadeCobrancaOnline: 'total',
        pagamentoOnlineObrigatorio: true,
      }),
    ).toEqual({
      permiteOnline: true,
      exigeOnline: true,
      modalidadesAceitas: ['total'],
    });

    expect(
      avaliarRegraPagamento({
        preco: 100,
        valorSinal: 100,
        pagamentoOnlineDisponivel: true,
        modalidadeCobrancaOnline: 'cliente_escolhe',
        pagamentoOnlineObrigatorio: true,
      }),
    ).toEqual({
      permiteOnline: true,
      exigeOnline: true,
      modalidadesAceitas: ['total'],
    });

    expect(
      avaliarRegraPagamento({
        preco: 100,
        valorSinal: 30,
        pagamentoOnlineDisponivel: true,
        modalidadeCobrancaOnline: 'cliente_escolhe',
        pagamentoOnlineObrigatorio: true,
      }),
    ).toEqual({
      permiteOnline: true,
      exigeOnline: true,
      modalidadesAceitas: ['sinal', 'total'],
    });
  });
});
