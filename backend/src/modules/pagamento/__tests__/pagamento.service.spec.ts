import { ConflictException, NotFoundException } from '@nestjs/common';
import { PagamentoService } from '@/modules/pagamento/pagamento.service';
import type { IniciarPagamentoInput } from '@/modules/pagamento/contracts';

describe('PagamentoService', () => {
  const repository = {
    buscarReserva: jest.fn(),
    buscarTentativaAtiva: jest.fn(),
    criarOuBuscarTentativa: jest.fn<
      Promise<unknown>,
      [
        IniciarPagamentoInput & {
          idempotencyKey: string;
        },
      ]
    >(),
    marcarPendente: jest.fn(),
    aplicarNotificacao: jest.fn(),
    buscarPagamento: jest.fn(),
    buscarCobrancaPorId: jest.fn(),
    listarCobrancasPendentesParaReconciliacao: jest.fn(),
  };
  const recebimentoPix = {
    buscarPagamentos: jest.fn(),
    provedorPagamentoAtivo: jest.fn(),
  };
  const provider = {
    name: 'fake',
    quotePix: jest.fn(),
    createPixPayment: jest.fn<Promise<unknown>, [{ idempotencyKey: string }]>(),
    getPixPayment: jest.fn(),
  };
  const agendamentoService = { buscarDetalhe: jest.fn() };
  const agendamentoAvisoService = {
    notificarAgendamentoPagoConfirmado: jest.fn(),
    notificarPagamentoAposPrazo: jest.fn(),
  };
  const service = new PagamentoService(
    repository as never,
    recebimentoPix as never,
    provider as never,
    agendamentoService as never,
    agendamentoAvisoService as never,
  );
  const entrada = {
    salaoId: 'salao-a',
    clienteId: 'cliente-a',
    agendamentoId: 'reserva-a',
    modalidade: 'sinal' as const,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    repository.buscarReserva.mockResolvedValue({
      id: 'reserva-a',
      salao_id: 'salao-a',
      cliente_id: 'cliente-a',
      estado: 'reservado',
      preco_total: '100.00',
      valor_sinal: '25.00',
      expira_em: new Date('2030-01-01T00:15:00.000Z'),
    });
    repository.buscarTentativaAtiva.mockResolvedValue(undefined);
    recebimentoPix.provedorPagamentoAtivo.mockReturnValue(true);
    recebimentoPix.buscarPagamentos.mockResolvedValue({
      provedorPagamentoAtivo: true,
      configuracao: {
        receber_pelo_site: true,
        modalidade_cobranca_online: 'cliente_escolhe',
        pagamento_online_obrigatorio: true,
        pix_tipo_chave: 'email',
        pix_chave: 'salao@example.com',
        pix_nome_recebedor: 'Salão A',
        pix_atualizado_em: new Date('2026-01-01T00:00:00.000Z'),
      },
    });
    provider.quotePix.mockResolvedValue({
      valorSalaoCentavos: 2500,
      taxaClienteCentavos: 100,
      totalClienteCentavos: 2600,
    });
    repository.criarOuBuscarTentativa.mockImplementation((input) =>
      Promise.resolve({
        id: 'cobranca-a',
        provedor: 'fake',
        idempotency_key: input.idempotencyKey,
        status: 'iniciando',
        modalidade: input.modalidade,
        valor: '25.00',
        taxa_cliente: '1.00',
        total_cliente: '26.00',
        pix_tipo_chave: 'email',
        pix_chave: 'salao@example.com',
        pix_nome_recebedor: 'Salão A',
      }),
    );
    provider.createPixPayment.mockResolvedValue({
      externalId: 'externo-a',
      status: 'pendente',
      instrucaoCliente: null,
    });
    repository.marcarPendente.mockResolvedValue({
      id: 'cobranca-a',
      status: 'pendente',
    });
  });

  it('inicia com preço do salão congelado, taxa separada e chave persistida', async () => {
    await service.iniciar({
      ...entrada,
      agora: new Date('2030-01-01T00:00:00.000Z'),
    });

    expect(repository.buscarReserva).toHaveBeenCalledWith({
      salaoId: 'salao-a',
      clienteId: 'cliente-a',
      id: 'reserva-a',
    });
    expect(provider.quotePix).toHaveBeenCalledWith({
      valorSalaoCentavos: 2500,
      recebedor: {
        tipoChave: 'email',
        chave: 'salao@example.com',
        nomeRecebedor: 'Salão A',
      },
    });
    const tentativa = repository.criarOuBuscarTentativa.mock.calls[0][0];
    expect(tentativa).toMatchObject({
      salaoId: 'salao-a',
      agendamentoId: 'reserva-a',
      modalidade: 'sinal',
      valorSalaoCentavos: 2500,
      taxaClienteCentavos: 100,
      totalClienteCentavos: 2600,
    });
    expect(tentativa.idempotencyKey).toBeTruthy();
    expect(provider.createPixPayment.mock.calls[0][0].idempotencyKey).toBe(
      tentativa.idempotencyKey,
    );
    expect(repository.marcarPendente).toHaveBeenCalledWith({
      salaoId: 'salao-a',
      cobrancaId: 'cobranca-a',
      externalId: 'externo-a',
      instrucaoCliente: null,
    });
  });

  it('retorna a tentativa ativa sem nova cotação', async () => {
    repository.buscarTentativaAtiva.mockResolvedValue({
      id: 'cobranca-existente',
      provedor: 'fake',
      status: 'pendente',
      modalidade: 'sinal',
    });

    await expect(
      service.iniciar({
        ...entrada,
        agora: new Date('2030-01-01T00:00:00.000Z'),
      }),
    ).resolves.toEqual(expect.objectContaining({ id: 'cobranca-existente' }));
    expect(provider.quotePix).not.toHaveBeenCalled();
    expect(repository.criarOuBuscarTentativa).not.toHaveBeenCalled();
  });

  it('recusa nova tentativa quando modalidade não é permitida pela regra atual do salão', async () => {
    recebimentoPix.buscarPagamentos.mockResolvedValueOnce({
      provedorPagamentoAtivo: true,
      configuracao: {
        receber_pelo_site: true,
        modalidade_cobranca_online: 'total',
        pagamento_online_obrigatorio: true,
        pix_tipo_chave: 'email',
        pix_chave: 'salao@example.com',
        pix_nome_recebedor: 'Salão A',
        pix_atualizado_em: new Date('2026-01-01T00:00:00.000Z'),
      },
    });

    await expect(
      service.iniciar({
        ...entrada,
        modalidade: 'sinal',
        agora: new Date('2030-01-01T00:00:00.000Z'),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(provider.quotePix).not.toHaveBeenCalled();
  });

  it('não cria pagamento para reserva alheia ou expirada', async () => {
    repository.buscarReserva.mockResolvedValueOnce(undefined);
    await expect(
      service.iniciar({
        ...entrada,
        agora: new Date('2030-01-01T00:00:00.000Z'),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(
      service.iniciar({
        ...entrada,
        agora: new Date('2030-01-01T00:15:00.000Z'),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(provider.quotePix).not.toHaveBeenCalled();
  });

  it('mantém a mesma chave após falha da chamada ao fake', async () => {
    provider.createPixPayment.mockRejectedValueOnce(new Error('timeout'));
    await expect(
      service.iniciar({
        ...entrada,
        agora: new Date('2030-01-01T00:00:00.000Z'),
      }),
    ).rejects.toThrow('timeout');

    const primeiraChave =
      provider.createPixPayment.mock.calls[0][0].idempotencyKey;
    repository.buscarTentativaAtiva.mockResolvedValueOnce({
      id: 'cobranca-a',
      provedor: 'fake',
      idempotency_key: primeiraChave,
      status: 'iniciando',
      modalidade: 'sinal',
      valor: '25.00',
      taxa_cliente: '1.00',
      total_cliente: '26.00',
      pix_tipo_chave: 'email',
      pix_chave: 'salao@example.com',
      pix_nome_recebedor: 'Salão A',
    });

    await service.iniciar({
      ...entrada,
      agora: new Date('2030-01-01T00:00:00.000Z'),
    });
    expect(provider.createPixPayment.mock.calls[1][0].idempotencyKey).toBe(
      primeiraChave,
    );
  });

  it('consulta somente pagamento da reserva pertencente à cliente', async () => {
    repository.buscarPagamento.mockResolvedValueOnce({
      id: 'cobranca-a',
      provedor: 'fake',
    });
    await expect(service.consultar(entrada)).resolves.toEqual({
      id: 'cobranca-a',
      provedor: 'fake',
    });
    expect(repository.buscarPagamento).toHaveBeenCalledWith({
      salaoId: entrada.salaoId,
      clienteId: entrada.clienteId,
      agendamentoId: entrada.agendamentoId,
    });
    repository.buscarPagamento.mockResolvedValueOnce(undefined);
    await expect(service.consultar(entrada)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('processa notificação normalizada dentro do salão indicado', async () => {
    const notificacao = {
      provider: 'fake',
      eventId: 'evento-a',
      externalPaymentId: 'externo-a',
      tipo: 'confirmado' as const,
      ocorridoEm: new Date(),
      valorPagoCentavos: 2600,
    };
    await service.processarNotificacao({ salaoId: 'salao-a', notificacao });
    expect(repository.aplicarNotificacao).toHaveBeenCalledWith(
      expect.objectContaining({
        salaoId: 'salao-a',
        notificacao,
        decidir: expect.any(Function) as unknown,
      }),
    );
  });

  it('transforma valor divergente da transação em conflito HTTP', async () => {
    repository.aplicarNotificacao.mockResolvedValueOnce('valor_divergente');
    await expect(
      service.processarNotificacao({
        salaoId: 'salao-a',
        notificacao: {
          provider: 'fake',
          eventId: 'evento-a',
          externalPaymentId: 'externo-a',
          tipo: 'confirmado',
          ocorridoEm: new Date(),
          valorPagoCentavos: 1,
        },
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it('recusa consulta e continuação de cobrança de outra origem', async () => {
    repository.buscarPagamento.mockResolvedValueOnce({
      id: 'old',
      provedor: 'efi',
    });
    await expect(service.consultar(entrada)).rejects.toThrow('outro provedor');
    repository.buscarTentativaAtiva.mockResolvedValueOnce({
      id: 'old',
      provedor: 'efi',
      modalidade: 'sinal',
    });
    await expect(
      service.iniciar({
        ...entrada,
        agora: new Date('2030-01-01T00:00:00.000Z'),
      }),
    ).rejects.toThrow('outro provedor');
    expect(provider.createPixPayment).not.toHaveBeenCalled();
  });

  it('recusa notificação sem origem antes de aplicar alterações financeiras', async () => {
    await expect(
      service.processarNotificacao({
        salaoId: 's1',
        notificacao: {
          eventId: 'e',
          externalPaymentId: 'id',
          tipo: 'confirmado',
          ocorridoEm: new Date(),
        } as never,
      }),
    ).rejects.toThrow('origem');
    expect(repository.aplicarNotificacao).not.toHaveBeenCalled();
  });

  it('dispara aviso de agendamento pago confirmado ao salão quando a reserva é promovida', async () => {
    repository.aplicarNotificacao.mockResolvedValueOnce({
      resultado: 'promovido',
      agendamentoId: 'reserva-a',
    });
    agendamentoService.buscarDetalhe.mockResolvedValueOnce({
      id: 'reserva-a',
      salao_id: 'salao-a',
    });

    await service.processarNotificacao({
      salaoId: 'salao-a',
      notificacao: {
        provider: 'fake',
        eventId: 'evento-1',
        externalPaymentId: 'ext-1',
        tipo: 'confirmado',
        ocorridoEm: new Date(),
        valorPagoCentavos: 10000,
      },
    });

    expect(agendamentoService.buscarDetalhe).toHaveBeenCalledWith({
      id: 'reserva-a',
      salaoId: 'salao-a',
    });
    expect(
      agendamentoAvisoService.notificarAgendamentoPagoConfirmado,
    ).toHaveBeenCalledWith({
      id: 'reserva-a',
      salao_id: 'salao-a',
    });
  });

  it('dispara aviso de pagamento após o prazo ao salão quando a reserva foi confirmada tardiamente', async () => {
    repository.aplicarNotificacao.mockResolvedValueOnce({
      resultado: 'confirmado_apos_expiracao',
      agendamentoId: 'reserva-a',
    });
    agendamentoService.buscarDetalhe.mockResolvedValueOnce({
      id: 'reserva-a',
      salao_id: 'salao-a',
    });

    await service.processarNotificacao({
      salaoId: 'salao-a',
      notificacao: {
        provider: 'fake',
        eventId: 'evento-2',
        externalPaymentId: 'ext-2',
        tipo: 'confirmado',
        ocorridoEm: new Date(),
        valorPagoCentavos: 10000,
      },
    });

    expect(
      agendamentoAvisoService.notificarPagamentoAposPrazo,
    ).toHaveBeenCalledWith({
      id: 'reserva-a',
      salao_id: 'salao-a',
    });
  });

  it('reconcilia cobranças pendentes consultando o provider', async () => {
    repository.listarCobrancasPendentesParaReconciliacao.mockResolvedValueOnce([
      {
        id: 'cobranca-1',
        id_externo: 'ext-1',
        criada_em: new Date('2030-01-01T00:00:00.000Z'),
        agendamento_id: 'reserva-1',
        provedor: 'fake',
      },
    ]);
    provider.getPixPayment.mockResolvedValueOnce({
      provider: 'fake',
      eventId: 'evt-1',
      externalPaymentId: 'ext-1',
      tipo: 'confirmado',
      ocorridoEm: new Date('2030-01-01T00:05:00.000Z'),
      valorPagoCentavos: 5000,
    });
    repository.aplicarNotificacao.mockResolvedValueOnce({
      resultado: 'promovido',
      agendamentoId: 'reserva-1',
    });

    const conc = await service.reconciliarCobrancasPendentes({
      salaoId: 'salao-a',
      agora: new Date('2030-01-01T00:15:00.000Z'),
    });

    expect(conc).toBe(1);
    expect(provider.getPixPayment).toHaveBeenCalledWith({
      externalId: 'ext-1',
      createdAt: new Date('2030-01-01T00:00:00.000Z'),
    });
  });
});
