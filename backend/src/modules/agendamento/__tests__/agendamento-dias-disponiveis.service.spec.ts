// A cadeia de imports chega em `@nestjs/schedule`, que é ESM e quebra no
// transform do Jest.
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
jest.mock('@/modules/cliente/cliente.service', () => ({
  ClienteService: class {},
}));
jest.mock('@/modules/aviso/agendamento-aviso.service', () => ({
  AgendamentoAvisoService: class {},
}));

import { AgendamentoDisponibilidadeService } from '@/modules/agendamento/agendamento-disponibilidade.service';
import { AgendamentoService } from '@/modules/agendamento/agendamento.service';

describe('AgendamentoService: dias disponíveis com o motor real', () => {
  const listarOcupacoesDoDia = jest.fn();
  const listarProfissionaisComJanelasNoDia = jest.fn();
  const configuracao = {
    granularidade_min: 60,
    antecedencia_min_horas: 24,
    antecedencia_max_dias: 5,
  };
  const service = new AgendamentoService(
    { listarOcupacoesDoDia } as never,
    new AgendamentoDisponibilidadeService(),
    {} as never,
    { listarProfissionaisComJanelasNoDia } as never,
    {
      buscarParaAgendamentoManual: () =>
        Promise.resolve({ id: 'procedimento-corte', duracao_min: 60 }),
    } as never,
    { buscar: () => Promise.resolve(configuracao) } as never,
    { obterFusoHorario: () => Promise.resolve('America/Sao_Paulo') } as never,
    {} as never,
    {} as never,
    {} as never,
  );
  const consulta = {
    salaoId: 'salao-ana',
    dados: { procedimento_id: 'procedimento-corte', mes: '2026-11' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    // 09:00 em São Paulo.
    jest.useFakeTimers().setSystemTime(new Date('2026-11-10T12:00:00.000Z'));
    listarProfissionaisComJanelasNoDia.mockResolvedValue([
      {
        id: 'profissional-ana',
        fechado: false,
        janelas: [{ hora_inicio: '14:00', hora_fim: '15:00' }],
      },
    ]);
    listarOcupacoesDoDia.mockResolvedValue([]);
  });

  afterEach(() => jest.useRealTimers());

  it('limita a cliente às antecedências mínima e máxima', async () => {
    const { dias } = await service.listarDiasDisponiveis(consulta);

    expect(dias).toEqual([
      '2026-11-11',
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
    ]);
  });

  it('mostra ao salão os dias livres fora das antecedências da cliente', async () => {
    const { dias } = await service.listarDiasDisponiveis({
      ...consulta,
      respeitarAntecedencia: false,
    });

    expect(dias[0]).toBe('2026-11-10');
    expect(dias.at(-1)).toBe('2026-11-30');
    expect(dias).toHaveLength(21);
  });

  it('na lista do salão, esconde só os horários de hoje que já passaram', async () => {
    listarProfissionaisComJanelasNoDia.mockResolvedValue([
      {
        id: 'profissional-ana',
        fechado: false,
        janelas: [{ hora_inicio: '08:00', hora_fim: '12:00' }],
      },
    ]);
    const listar = (data: string) =>
      service.listarHorariosLivres({
        salaoId: 'salao-ana',
        dados: { procedimento_id: 'procedimento-corte', data },
      });

    const hoje = await listar('2026-11-10');
    const ontem = await listar('2026-11-09');

    expect(hoje.horarios.map(({ hora_inicio }) => hora_inicio)).not.toContain(
      '08:00',
    );
    expect(hoje.horarios.at(-1)).toEqual({ hora_inicio: '11:00' });
    expect(ontem.horarios[0]).toEqual({ hora_inicio: '08:00' });
  });

  it('na remarcação, não conta o próprio agendamento como ocupado', async () => {
    const ocupacao = {
      id: 'agendamento-ana',
      profissional_id: 'profissional-ana',
      inicio_em: new Date('2026-11-12T17:00:00.000Z'),
      duracao_min: 60,
    };
    listarOcupacoesDoDia.mockImplementation(
      ({
        data,
        ignorarAgendamentoId,
      }: {
        data: string;
        ignorarAgendamentoId?: string;
      }) =>
        Promise.resolve(
          data === '2026-11-12' && ignorarAgendamentoId !== ocupacao.id
            ? [ocupacao]
            : [],
        ),
    );

    const semRemarcar = await service.listarDiasDisponiveis({
      ...consulta,
      respeitarAntecedencia: false,
    });
    const remarcando = await service.listarDiasDisponiveis({
      ...consulta,
      respeitarAntecedencia: false,
      remarcacao: {
        agendamentoId: 'agendamento-ana',
        profissionalId: 'profissional-ana',
        duracaoMin: 60,
      },
    });

    expect(semRemarcar.dias).not.toContain('2026-11-12');
    expect(remarcando.dias).toContain('2026-11-12');
  });

  it('na remarcação, usa a duração congelada e só a profissional do agendamento', async () => {
    listarProfissionaisComJanelasNoDia.mockResolvedValue([
      {
        id: 'profissional-ana',
        fechado: false,
        janelas: [{ hora_inicio: '14:00', hora_fim: '15:00' }],
      },
      {
        id: 'profissional-beatriz',
        fechado: false,
        janelas: [{ hora_inicio: '09:00', hora_fim: '18:00' }],
      },
    ]);

    const { dias } = await service.listarDiasDisponiveis({
      ...consulta,
      respeitarAntecedencia: false,
      remarcacao: {
        agendamentoId: 'agendamento-ana',
        profissionalId: 'profissional-ana',
        duracaoMin: 90,
      },
    });

    expect(dias).toEqual([]);
  });
});
