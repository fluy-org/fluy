jest.mock(
  '@/modules/notificacao-celular/notificacao-celular-envio.service',
  () => ({
    NotificacaoCelularEnvioService: class NotificacaoCelularEnvioService {},
  }),
);
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_MINUTE: '* * * * *' },
}));

import { Logger } from '@nestjs/common';
import type { EnviarNotificacaoCelularInput } from '@/modules/notificacao-celular/contracts';
import type { NotificacaoCelularEnvioService } from '@/modules/notificacao-celular/notificacao-celular-envio.service';
import type {
  EnvioProximoAtendimentoReservado,
  ReservarEnviosInput,
} from '@/modules/proximo-atendimento/contracts';
import type { ProximoAtendimentoRepository } from '@/modules/proximo-atendimento/proximo-atendimento.repository';
import { ProximoAtendimentoService } from '@/modules/proximo-atendimento/proximo-atendimento.service';

const AGORA = new Date('2030-01-10T16:30:00Z');

function criarEnvio(
  dados: Partial<EnvioProximoAtendimentoReservado> = {},
): EnvioProximoAtendimentoReservado {
  return {
    salaoId: 'salao-1',
    usuarioSalaoId: 'usuario-salao-1',
    agendamentoId: 'agendamento-1',
    inicioEm: new Date('2030-01-10T17:00:00Z'),
    fusoHorario: 'America/Sao_Paulo',
    cliente: { nome: 'Ana' },
    procedimento: { nome: 'Corte' },
    ...dados,
  };
}

function aguardarMicrotarefas(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

describe('ProximoAtendimentoService', () => {
  const reservarEnvios = jest.fn<
    Promise<EnvioProximoAtendimentoReservado[]>,
    [ReservarEnviosInput]
  >();
  const estaDisponivel = jest.fn<boolean, []>();
  const enviar = jest.fn<Promise<void>, [EnviarNotificacaoCelularInput]>();
  const registrarErro = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
  const service = new ProximoAtendimentoService(
    { reservarEnvios } as unknown as ProximoAtendimentoRepository,
    { estaDisponivel, enviar } as unknown as NotificacaoCelularEnvioService,
  );
  const processar = () => service.processar(() => AGORA);

  beforeEach(() => {
    reservarEnvios.mockReset().mockResolvedValue([]);
    estaDisponivel.mockReset().mockReturnValue(true);
    enviar.mockReset().mockResolvedValue(undefined);
    registrarErro.mockClear();
  });

  afterAll(() => registrarErro.mockRestore());

  it('não reserva nada enquanto o envio está indisponível', async () => {
    estaDisponivel.mockReturnValue(false);

    await processar();

    expect(reservarEnvios).not.toHaveBeenCalled();
  });

  it('envia cada reserva para a pessoa e o salão da própria linha', async () => {
    reservarEnvios.mockResolvedValueOnce([
      criarEnvio(),
      criarEnvio({
        salaoId: 'salao-2',
        usuarioSalaoId: 'usuario-salao-2',
        agendamentoId: 'agendamento-2',
        cliente: { nome: 'Bia' },
      }),
    ]);

    await processar();

    expect(reservarEnvios).toHaveBeenCalledWith({ agora: AGORA, limite: 100 });
    expect(enviar.mock.calls.map(([input]) => input)).toEqual([
      {
        salaoId: 'salao-1',
        usuarioSalaoId: 'usuario-salao-1',
        conteudo: {
          titulo: 'Próximo atendimento',
          mensagem: 'Corte com Ana às 14:00, em 30 minutos',
          rota: '/painel/agenda/agendamento-1',
          marcador: 'proximo-atendimento-agendamento-1',
          validadeSegundos: 1800,
        },
      },
      expect.objectContaining({
        salaoId: 'salao-2',
        usuarioSalaoId: 'usuario-salao-2',
        conteudo: expect.objectContaining({
          mensagem: 'Corte com Bia às 14:00, em 30 minutos',
          rota: '/painel/agenda/agendamento-2',
        }) as unknown,
      }),
    ]);
  });

  it('continua após um lote incompleto até não haver mais nada', async () => {
    reservarEnvios
      .mockResolvedValueOnce([criarEnvio()])
      .mockResolvedValueOnce([criarEnvio(), criarEnvio()]);

    await processar();

    expect(reservarEnvios).toHaveBeenCalledTimes(3);
    expect(enviar).toHaveBeenCalledTimes(3);
  });

  it('segue avisando os demais enquanto um envio está lento', async () => {
    let liberar: () => void = () => undefined;
    enviar.mockImplementation(({ salaoId }) =>
      salaoId === 'lento'
        ? new Promise<void>((resolve) => {
            liberar = resolve;
          })
        : Promise.resolve(),
    );
    reservarEnvios
      .mockResolvedValueOnce([
        criarEnvio({ salaoId: 'lento' }),
        ...Array.from({ length: 99 }, () => criarEnvio()),
      ])
      .mockResolvedValueOnce(Array.from({ length: 50 }, () => criarEnvio()));
    let terminou = false;

    const processamento = processar().then(() => {
      terminou = true;
    });
    await aguardarMicrotarefas();

    expect(enviar).toHaveBeenCalledTimes(150);
    expect(terminou).toBe(false);

    liberar();
    await processamento;
    expect(terminou).toBe(true);
  });

  it('nunca passa de 20 envios ao mesmo tempo', async () => {
    let simultaneos = 0;
    let maximo = 0;
    enviar.mockImplementation(async () => {
      simultaneos += 1;
      maximo = Math.max(maximo, simultaneos);
      await aguardarMicrotarefas();
      simultaneos -= 1;
    });
    reservarEnvios.mockResolvedValueOnce(
      Array.from({ length: 65 }, () => criarEnvio()),
    );

    await processar();

    expect(enviar).toHaveBeenCalledTimes(65);
    expect(maximo).toBe(20);
  });

  it('uma linha com problema não impede as outras', async () => {
    reservarEnvios.mockResolvedValueOnce([
      criarEnvio({ fusoHorario: 'fuso/invalido' }),
      criarEnvio({ salaoId: 'salao-2' }),
    ]);

    await processar();

    expect(enviar).toHaveBeenCalledTimes(1);
    expect(enviar.mock.calls[0][0].salaoId).toBe('salao-2');
    expect(registrarErro).toHaveBeenCalledTimes(1);
  });

  it('não envia o que começou enquanto esperava a vez', async () => {
    reservarEnvios.mockResolvedValueOnce([criarEnvio({ inicioEm: AGORA })]);

    await processar();

    expect(enviar).not.toHaveBeenCalled();
  });

  it('espera os envios em andamento quando a reserva seguinte falha', async () => {
    let enviado = false;
    enviar.mockImplementation(async () => {
      await aguardarMicrotarefas();
      enviado = true;
    });
    reservarEnvios
      .mockResolvedValueOnce([criarEnvio()])
      .mockRejectedValueOnce(new Error('Falha no banco.'));

    await expect(processar()).rejects.toThrow('Falha no banco.');
    expect(enviado).toBe(true);
  });

  it('a rotina registra a falha sem derrubar o servidor', async () => {
    reservarEnvios.mockRejectedValue(new Error('Falha no banco.'));

    await expect(service.processarAgendamento()).resolves.toBeUndefined();
    expect(registrarErro).toHaveBeenCalledTimes(1);
  });

  it('roda também quando a API sobe', async () => {
    service.onApplicationBootstrap();
    await aguardarMicrotarefas();

    expect(reservarEnvios).toHaveBeenCalledTimes(1);
  });
});
