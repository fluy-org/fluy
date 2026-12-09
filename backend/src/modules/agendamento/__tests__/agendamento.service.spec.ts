jest.mock('@/modules/salao/salao-consulta.service', () => ({
  SalaoConsultaService: class {},
}));
jest.mock('@/modules/salao-configuracao/salao-configuracao.service', () => ({
  SalaoConfiguracaoService: class {},
}));
jest.mock('@/modules/disponibilidade/disponibilidade.service', () => ({
  DisponibilidadeService: class {},
}));
jest.mock('@/modules/procedimento/procedimento.service', () => ({
  ProcedimentoService: class {},
}));
jest.mock('@/modules/salao-configuracao/recebimento-pix.service', () => ({
  RecebimentoPixService: class {},
}));
import { AgendamentoService } from '@/modules/agendamento/agendamento.service';
import { ConflictException } from '@nestjs/common';

jest.mock('@/modules/cliente/cliente.service', () => ({
  ClienteService: class {},
}));
jest.mock('@/modules/aviso/agendamento-aviso.service', () => ({
  AgendamentoAvisoService: class {},
}));

describe('AgendamentoService: dispensa de antecipação pública', () => {
  const repository = {
    criar: jest.fn(),
    possuiAgendamentoDoProcedimentoNoDia: jest.fn(),
    buscarAgendamentoDoProcedimentoNoDia: jest.fn(),
  };
  const avaliarHorario = jest.fn();
  const cliente = { buscarPorId: jest.fn() };
  const recebimentoPixService = {
    verificarPagamentoOnlineDisponivel: jest.fn(),
  };
  const service = new AgendamentoService(
    repository as never,
    { avaliarHorario } as never,
    { validarCriacao: jest.fn() } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    cliente as never,
    {} as never,
    recebimentoPixService as never,
  );
  const input = {
    salaoId: 'salao-a',
    exigirSemSinal: true,
    dados: {
      cliente_id: 'cliente-a',
      procedimento_id: 'procedimento-a',
      data: '2030-01-01',
      hora_inicio: '10:00',
      confirmar_excecoes: false,
    },
  };
  beforeEach(() => {
    jest.clearAllMocks();
    avaliarHorario.mockReturnValue({ profissionalId: 'profissional-a' });
    repository.criar.mockResolvedValue({
      id: 'agendamento-a',
      estado: 'agendado',
    });
    recebimentoPixService.verificarPagamentoOnlineDisponivel.mockResolvedValue(true);
  });
  function configurarSinal(valor: string, politica: 'obrigatorio' | 'opcional' = 'obrigatorio') {
    jest.spyOn(service, 'buscarDadosParaAvaliacaoHorario').mockResolvedValue({
      fusoHorario: 'America/Sao_Paulo',
      configuracao: {},
      profissionais: [],
      ocupacoes: [],
      procedimento: {
        preco: '100.00',
        tipo_sinal: 'fixo',
        valor_sinal: valor,
        politica_sinal: politica,
        duracao_min: 30,
      },
    } as never);
  }
  it('impede confirmar sem pagamento quando o sinal é positivo, online disponível e política obrigatória', async () => {
    configurarSinal('25.00', 'obrigatorio');
    await expect(service.criar(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repository.criar).not.toHaveBeenCalled();
  });
  it('permite agendar com sinal quando pagamento online estiver indisponível no salão', async () => {
    recebimentoPixService.verificarPagamentoOnlineDisponivel.mockResolvedValue(false);
    configurarSinal('25.00', 'obrigatorio');
    await expect(service.criar(input)).resolves.toMatchObject({
      estado: 'agendado',
    });
    expect(repository.criar).toHaveBeenCalledWith(
      expect.objectContaining({
        salaoId: 'salao-a',
        valorSinal: '25.00',
        pagamentoNoSalao: true,
      }),
    );
  });
  it('permite agendar com sinal quando política for opcional e cliente escolheu pagar no salão', async () => {
    recebimentoPixService.verificarPagamentoOnlineDisponivel.mockResolvedValue(true);
    configurarSinal('25.00', 'opcional');
    await expect(
      service.criar({ ...input, pagamentoNoSalao: true }),
    ).resolves.toMatchObject({
      estado: 'agendado',
    });
    expect(repository.criar).toHaveBeenCalledWith(
      expect.objectContaining({
        salaoId: 'salao-a',
        valorSinal: '25.00',
        pagamentoNoSalao: true,
      }),
    );
  });
  it('impede agendar quando política for opcional mas cliente não escolheu pagar no salão', async () => {
    recebimentoPixService.verificarPagamentoOnlineDisponivel.mockResolvedValue(true);
    configurarSinal('25.00', 'opcional');
    await expect(service.criar(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repository.criar).not.toHaveBeenCalled();
  });
  it('confirma sinal zero sem criar cobrança nem reserva paga', async () => {
    configurarSinal('0.00');
    await expect(service.criar(input)).resolves.toMatchObject({
      estado: 'agendado',
    });
    expect(repository.criar).toHaveBeenCalledWith(
      expect.objectContaining({ salaoId: 'salao-a', valorSinal: '0.00' }),
    );
  });

  it('informa que a cliente já tem reserva aguardando pagamento quando procedimento duplicado for reservado', async () => {
    configurarSinal('0.00');
    repository.buscarAgendamentoDoProcedimentoNoDia.mockResolvedValue({
      id: 'reserva-pendente',
      estado: 'reservado',
    });

    await expect(
      service.criar({
        ...input,
        publico: true,
        bloquearProcedimentoDuplicadoNoDia: true,
      }),
    ).rejects.toThrow(
      new ConflictException('Você já tem uma reserva aguardando pagamento neste dia.'),
    );

    await expect(
      service.criar({ ...input, bloquearProcedimentoDuplicadoNoDia: true }),
    ).rejects.toThrow(
      new ConflictException(
        'A cliente já tem uma reserva aguardando pagamento neste dia.',
      ),
    );
  });

  it('informa que a cliente já tem procedimento agendado quando procedimento duplicado for agendado', async () => {
    configurarSinal('0.00');
    repository.buscarAgendamentoDoProcedimentoNoDia.mockResolvedValue({
      id: 'agendamento-existente',
      estado: 'agendado',
    });

    await expect(
      service.criar({
        ...input,
        publico: true,
        bloquearProcedimentoDuplicadoNoDia: true,
      }),
    ).rejects.toThrow(
      new ConflictException('Você já possui este procedimento agendado neste dia.'),
    );

    await expect(
      service.criar({ ...input, bloquearProcedimentoDuplicadoNoDia: true }),
    ).rejects.toThrow(
      new ConflictException(
        'A cliente já possui este procedimento agendado neste dia.',
      ),
    );
  });
});

describe('AgendamentoService: listarDiasDisponiveis', () => {
  const repository = {
    listarOcupacoesDoDia: jest.fn(),
  };
  const agendamentoDisponibilidadeService = {
    listarHorariosLivres: jest.fn(),
  };
  const disponibilidadeService = {
    listarProfissionaisComJanelasNoDia: jest.fn(),
  };
  const procedimentoService = {
    buscarParaAgendamentoManual: jest.fn(),
  };
  const salaoConfiguracaoService = {
    buscar: jest.fn(),
  };
  const salaoConsultaService = {
    obterFusoHorario: jest.fn(),
  };

  const service = new AgendamentoService(
    repository as never,
    agendamentoDisponibilidadeService as never,
    {} as never,
    disponibilidadeService as never,
    procedimentoService as never,
    salaoConfiguracaoService as never,
    salaoConsultaService as never,
    {} as never,
    {} as never,
    {} as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(new Date('2026-11-10T12:00:00.000Z'));
    salaoConsultaService.obterFusoHorario.mockResolvedValue('America/Sao_Paulo');
    salaoConfiguracaoService.buscar.mockResolvedValue({
      granularidade_min: 30,
      antecedencia_min_horas: 2,
      antecedencia_max_dias: 5,
    });
    procedimentoService.buscarParaAgendamentoManual.mockResolvedValue({
      id: 'proc-1',
      duracao_min: 30,
    });
    repository.listarOcupacoesDoDia.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('retorna dias com vaga, dias_bloqueados quando todas profissionais estão fechadas e busca metadados do salão uma única vez', async () => {
    disponibilidadeService.listarProfissionaisComJanelasNoDia.mockImplementation(
      async ({ data }: { data: string }) => {
        if (data === '2026-11-05' || data === '2026-11-12') {
          return [{ id: 'prof-1', fechado: true, janelas: [] }];
        }
        return [{ id: 'prof-1', fechado: false, janelas: [{ hora_inicio: '09:00', hora_fim: '18:00' }] }];
      },
    );
    agendamentoDisponibilidadeService.listarHorariosLivres.mockImplementation(
      ({ data }: { data: string }) => (data === '2026-11-11' || data === '2026-11-20' ? ['09:00'] : []),
    );

    const resultado = await service.listarDiasDisponiveis({
      salaoId: 'salao-1',
      dados: { procedimento_id: 'proc-1', mes: '2026-11' },
      respeitarAntecedenciaMax: false,
    });

    expect(resultado).toEqual({
      mes: '2026-11',
      dias: ['2026-11-11', '2026-11-20'],
      dias_bloqueados: ['2026-11-05', '2026-11-12'],
    });
    expect(salaoConsultaService.obterFusoHorario).toHaveBeenCalledTimes(1);
    expect(salaoConfiguracaoService.buscar).toHaveBeenCalledTimes(1);
    expect(procedimentoService.buscarParaAgendamentoManual).toHaveBeenCalledTimes(1);
  });
});
