jest.mock('@/modules/agendamento/agendamento.service', () => ({
  AgendamentoService: class AgendamentoService {},
}));

jest.mock('@/modules/cliente/cliente.service', () => ({
  ClienteService: class ClienteService {},
}));

jest.mock('@/modules/agendamento/agendamento-cancelamento.service', () => ({
  AgendamentoCancelamentoService: class AgendamentoCancelamentoService {},
}));

jest.mock('@/modules/aviso/calendario-ics.service', () => ({
  CalendarioIcsService: class CalendarioIcsService {},
}));

jest.mock('@/modules/aviso/agendamento-aviso.service', () => ({
  AgendamentoAvisoService: class AgendamentoAvisoService {},
}));

import { ConflictException, NotFoundException } from '@nestjs/common';
import type { AgendamentoCancelamentoService } from '@/modules/agendamento/agendamento-cancelamento.service';
import { AgendamentoPublicoService } from '@/modules/agendamento/agendamento-publico.service';
import type { AgendamentoService } from '@/modules/agendamento/agendamento.service';
import type { ClienteService } from '@/modules/cliente/cliente.service';
import type { CalendarioIcsService } from '@/modules/aviso/calendario-ics.service';
import type { AgendamentoAvisoService } from '@/modules/aviso/agendamento-aviso.service';

describe('AgendamentoPublicoService', () => {
  const listarHorariosLivres = jest.fn();
  const listarDiasDisponiveis = jest.fn();
  const criar = jest.fn();
  const buscarDetalhe = jest.fn();
  const cancelar = jest.fn();
  const listarAgendamentos = jest.fn();
  const resolverSessaoPublica = jest.fn();
  const gerarCalendario = jest.fn();
  const notificarCriacaoPublica = jest.fn();
  const notificarCancelamentoPelaCliente = jest.fn();
  const service = new AgendamentoPublicoService(
    {
      listarHorariosLivres,
      listarDiasDisponiveis,
      criar,
      buscarDetalhe,
    } as unknown as AgendamentoService,
    { cancelar } as unknown as AgendamentoCancelamentoService,
    {
      resolverSessaoPublica,
      listarAgendamentos,
    } as unknown as ClienteService,
    { gerar: gerarCalendario } as unknown as CalendarioIcsService,
    {
      notificarCriacaoPublica,
      notificarCancelamentoPelaCliente,
    } as unknown as AgendamentoAvisoService,
  );
  const dados = {
    credencial: 'ca76ae02-2e2f-4d50-b7c6-d0d2a45523b3',
    procedimento_id: '2fba8eaa-39c5-4b74-856a-46c9a526c9ee',
    data: '2026-09-29',
  };

  beforeEach(() => jest.clearAllMocks());
  afterEach(() => jest.useRealTimers());

  it('valida a sessão no salão do path antes de consultar o motor', async () => {
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-1' });
    listarHorariosLivres.mockResolvedValue({ data: dados.data, horarios: [] });

    await service.listarHorariosLivres({ salaoId: 'salao-do-path', dados });

    expect(resolverSessaoPublica).toHaveBeenCalledWith({
      salaoId: 'salao-do-path',
      credencial: dados.credencial,
    });
    expect(listarHorariosLivres).toHaveBeenCalledWith({
      salaoId: 'salao-do-path',
      dados: {
        procedimento_id: dados.procedimento_id,
        data: dados.data,
      },
      apenasDisponiveis: true,
      bloquearInicioPassado: true,
    });
  });

  it('rejeita credencial que não pertence ao salão do path', async () => {
    resolverSessaoPublica.mockResolvedValue(undefined);

    await expect(
      service.listarHorariosLivres({ salaoId: 'outro-salao', dados }),
    ).rejects.toThrow(
      new NotFoundException(
        'Sua identificação não foi encontrada neste aparelho. Informe seu nome e WhatsApp novamente.',
      ),
    );
    expect(listarHorariosLivres).not.toHaveBeenCalled();
  });

  it('permite consultar horários livres sem credencial', async () => {
    listarHorariosLivres.mockResolvedValue({ data: dados.data, horarios: [] });

    await service.listarHorariosLivres({
      salaoId: 'salao-do-path',
      dados: {
        procedimento_id: dados.procedimento_id,
        data: dados.data,
      },
    });

    expect(resolverSessaoPublica).not.toHaveBeenCalled();
    expect(listarHorariosLivres).toHaveBeenCalledWith({
      salaoId: 'salao-do-path',
      dados: {
        procedimento_id: dados.procedimento_id,
        data: dados.data,
      },
      apenasDisponiveis: true,
      bloquearInicioPassado: true,
    });
  });

  it('permite consultar dias disponíveis sem credencial', async () => {
    listarDiasDisponiveis.mockResolvedValue({
      mes: '2026-10',
      dias: ['2026-10-31'],
    });

    await service.listarDiasDisponiveis({
      salaoId: 'salao-do-path',
      dados: {
        procedimento_id: dados.procedimento_id,
        mes: '2026-10',
      },
    });

    expect(resolverSessaoPublica).not.toHaveBeenCalled();
    expect(listarDiasDisponiveis).toHaveBeenCalledWith({
      salaoId: 'salao-do-path',
      dados: {
        procedimento_id: dados.procedimento_id,
        mes: '2026-10',
      },
    });
  });
  it('cria usando a cliente da sessao e revalida pelo motor', async () => {
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    criar.mockResolvedValue({ id: 'agendamento-1' });
    buscarDetalhe.mockResolvedValue({
      id: 'agendamento-1',
      cliente: { id: 'cliente-da-sessao' },
    });

    await service.criar({
      salaoId: 'salao-do-path',
      dados: {
        ...dados,
        hora_inicio: '10:00',
        confirmar_excecoes: false,
      },
    });

    expect(criar).toHaveBeenCalledWith(
      expect.objectContaining({
        exigirSemSinal: true,
        salaoId: 'salao-do-path',
        bloquearProcedimentoDuplicadoNoDia: true,
        notificarCliente: false,
        publico: true,
        pagamentoNoSalao: false,
        dados: {
          cliente_id: 'cliente-da-sessao',
          procedimento_id: dados.procedimento_id,
          data: dados.data,
          hora_inicio: '10:00',
          confirmar_excecoes: false,
        },
      }),
    );
    expect(notificarCriacaoPublica).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'agendamento-1' }),
    );
  });

  it('repassa pagamentoNoSalao ao agendamentoService quando opção no_salao for informada', async () => {
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    criar.mockResolvedValue({ id: 'agendamento-1', estado: 'agendado' });
    buscarDetalhe.mockResolvedValue({ id: 'agendamento-1' });

    await service.criar({
      salaoId: 'salao-do-path',
      dados: {
        ...dados,
        hora_inicio: '10:00',
        confirmar_excecoes: false,
        opcao_pagamento: 'no_salao',
      },
    });

    expect(criar).toHaveBeenCalledWith(
      expect.objectContaining({
        pagamentoNoSalao: true,
      }),
    );
  });

  it('reserva com a cliente da sessão sem enviar aviso de agendamento confirmado', async () => {
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    criar.mockResolvedValue({ id: 'reserva-1', estado: 'reservado' });

    await service.reservar({
      salaoId: 'salao-do-path',
      dados: {
        ...dados,
        hora_inicio: '10:00',
        confirmar_excecoes: false,
      },
    });

    expect(criar).toHaveBeenCalledWith(
      expect.objectContaining({
        salaoId: 'salao-do-path',
        reservar: true,
        bloquearProcedimentoDuplicadoNoDia: true,
        publico: true,
      }),
    );
    expect(notificarCriacaoPublica).not.toHaveBeenCalled();
  });

  it('lista somente os agendamentos da cliente resolvida pela sessao', async () => {
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    listarAgendamentos.mockResolvedValue({ itens: [] });

    await service.listar({
      salaoId: 'salao-do-path',
      dados: { credencial: dados.credencial, cursor: 'cursor-2' },
    });

    expect(listarAgendamentos).toHaveBeenCalledWith({
      id: 'cliente-da-sessao',
      salaoId: 'salao-do-path',
      cursor: 'cursor-2',
    });
  });

  it('lista somente os agendamentos da própria sessão quando a sessão não é verificada', async () => {
    resolverSessaoPublica.mockResolvedValue({
      cliente: { id: 'cliente-da-sessao' },
      sessao: { id: 'sessao-1' },
      verificada: false,
    });
    listarAgendamentos.mockResolvedValue({ itens: [] });

    await service.listar({
      salaoId: 'salao-do-path',
      dados: { credencial: dados.credencial, cursor: 'cursor-2' },
    });

    expect(listarAgendamentos).toHaveBeenCalledWith({
      id: 'cliente-da-sessao',
      salaoId: 'salao-do-path',
      cursor: 'cursor-2',
      sessaoClienteId: 'sessao-1',
    });
  });

  it('nao revela o agendamento de outra cliente', async () => {
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    buscarDetalhe.mockResolvedValue({
      cliente: { id: 'outra-cliente' },
    });

    await expect(
      service.buscarDetalhe({
        id: 'agendamento-1',
        salaoId: 'salao-do-path',
        dados: { credencial: dados.credencial },
      }),
    ).rejects.toThrow(new NotFoundException('Agendamento não encontrado.'));
  });

  it('nao revela o agendamento de outra sessao para sessao nao-verificada', async () => {
    resolverSessaoPublica.mockResolvedValue({
      cliente: { id: 'cliente-da-sessao' },
      sessao: { id: 'sessao-nova' },
      verificada: false,
    });
    buscarDetalhe.mockResolvedValue({
      id: 'agendamento-1',
      cliente: { id: 'cliente-da-sessao' },
      sessao_cliente_id: 'sessao-antiga',
    });

    await expect(
      service.buscarDetalhe({
        id: 'agendamento-1',
        salaoId: 'salao-do-path',
        dados: { credencial: dados.credencial },
      }),
    ).rejects.toThrow(new NotFoundException('Agendamento não encontrado.'));
  });

  it('cancela o proprio agendamento confirmado pelo servico compartilhado', async () => {
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    buscarDetalhe.mockResolvedValue({
      inicio_em: new Date('2099-01-01T12:00:00.000Z'),
      duracao_min: 60,
      estado: 'agendado',
      cliente: { id: 'cliente-da-sessao' },
    });
    cancelar.mockResolvedValue({
      id: 'agendamento-1',
      estado: 'cancelado',
    });

    await service.cancelar({
      id: 'agendamento-1',
      salaoId: 'salao-do-path',
      dados: { credencial: dados.credencial },
    });

    expect(cancelar).toHaveBeenCalledWith({
      id: 'agendamento-1',
      salaoId: 'salao-do-path',
      dados: { motivo: 'Cancelado pela cliente.' },
      canceladoPor: 'cliente',
      notificarCliente: false,
    });
    expect(notificarCancelamentoPelaCliente).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'agendamento-1' }),
    );
  });

  it('impede a cliente de cancelar um atendimento que já terminou', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-10T15:00:00.000Z'));
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    const agendamento = {
      id: 'agendamento-1',
      estado: 'agendado',
      cliente: { id: 'cliente-da-sessao' },
      inicio_em: new Date('2026-11-10T14:00:00.000Z'),
    };
    const pedido = {
      id: 'agendamento-1',
      salaoId: 'salao-do-path',
      dados: { credencial: dados.credencial },
    };

    buscarDetalhe.mockResolvedValue({ ...agendamento, duracao_min: 60 });
    await expect(service.cancelar(pedido)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(cancelar).not.toHaveBeenCalled();

    // Durante o atendimento o cancelamento segue aceito, como na regra.
    buscarDetalhe.mockResolvedValue({ ...agendamento, duracao_min: 90 });
    cancelar.mockResolvedValue({ id: 'agendamento-1', estado: 'cancelado' });
    await expect(service.cancelar(pedido)).resolves.toMatchObject({
      estado: 'cancelado',
    });
  });

  it('permite a cliente cancelar reserva pendente (reservado) sem notificar atendimento cancelado', async () => {
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    buscarDetalhe.mockResolvedValue({
      inicio_em: new Date('2099-01-01T12:00:00.000Z'),
      duracao_min: 60,
      id: 'reserva-1',
      estado: 'reservado',
      cliente: { id: 'cliente-da-sessao' },
    });
    cancelar.mockResolvedValue({
      id: 'reserva-1',
      estado: 'cancelado',
    });

    await service.cancelar({
      id: 'reserva-1',
      salaoId: 'salao-do-path',
      dados: { credencial: dados.credencial },
    });

    expect(cancelar).toHaveBeenCalledWith({
      id: 'reserva-1',
      salaoId: 'salao-do-path',
      dados: { motivo: 'Reserva cancelada pela cliente.' },
      canceladoPor: 'cliente',
      notificarCliente: false,
    });
    expect(notificarCancelamentoPelaCliente).not.toHaveBeenCalled();
  });

  it('rejeita o cancelamento de agendamento de outra sessao quando a sessao nao e verificada', async () => {
    resolverSessaoPublica.mockResolvedValue({
      cliente: { id: 'cliente-da-sessao' },
      sessao: { id: 'sessao-nova' },
      verificada: false,
    });
    buscarDetalhe.mockResolvedValue({
      inicio_em: new Date('2099-01-01T12:00:00.000Z'),
      duracao_min: 60,
      id: 'agendamento-1',
      cliente: { id: 'cliente-da-sessao' },
      sessao_cliente_id: 'sessao-antiga',
      estado: 'agendado',
    });

    await expect(
      service.cancelar({
        id: 'agendamento-1',
        salaoId: 'salao-do-path',
        dados: { credencial: dados.credencial },
      }),
    ).rejects.toThrow(new NotFoundException('Agendamento não encontrado.'));
    expect(cancelar).not.toHaveBeenCalled();
  });

  it('permite o cancelamento de agendamento da propria sessao nao-verificada', async () => {
    resolverSessaoPublica.mockResolvedValue({
      cliente: { id: 'cliente-da-sessao' },
      sessao: { id: 'sessao-nova' },
      verificada: false,
    });
    buscarDetalhe.mockResolvedValue({
      inicio_em: new Date('2099-01-01T12:00:00.000Z'),
      duracao_min: 60,
      id: 'agendamento-1',
      cliente: { id: 'cliente-da-sessao' },
      sessao_cliente_id: 'sessao-nova',
      estado: 'agendado',
    });
    cancelar.mockResolvedValue({
      id: 'agendamento-1',
      estado: 'cancelado',
    });

    await service.cancelar({
      id: 'agendamento-1',
      salaoId: 'salao-do-path',
      dados: { credencial: dados.credencial },
    });

    expect(cancelar).toHaveBeenCalledWith({
      id: 'agendamento-1',
      salaoId: 'salao-do-path',
      dados: { motivo: 'Cancelado pela cliente.' },
      canceladoPor: 'cliente',
      notificarCliente: false,
    });
  });

  it('gera calendário apenas para agendamento da cliente da sessão', async () => {
    const agendamento = {
      id: 'agendamento-1',
      cliente: { id: 'cliente-da-sessao' },
    };
    const calendario = { conteudo: 'BEGIN:VCALENDAR', metodo: 'REQUEST' };
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    buscarDetalhe.mockResolvedValue(agendamento);
    gerarCalendario.mockResolvedValue(calendario);

    await expect(
      service.gerarCalendario({
        id: agendamento.id,
        salaoId: 'salao-do-path',
        dados: { credencial: dados.credencial },
      }),
    ).resolves.toBe(calendario);
    expect(gerarCalendario).toHaveBeenCalledWith(agendamento);
  });

  it('rejeita o cancelamento de agendamento encerrado', async () => {
    resolverSessaoPublica.mockResolvedValue({ id: 'cliente-da-sessao' });
    buscarDetalhe.mockResolvedValue({
      estado: 'cancelado',
      cliente: { id: 'cliente-da-sessao' },
    });

    await expect(
      service.cancelar({
        id: 'agendamento-1',
        salaoId: 'salao-do-path',
        dados: { credencial: dados.credencial },
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(cancelar).not.toHaveBeenCalled();
  });
});
