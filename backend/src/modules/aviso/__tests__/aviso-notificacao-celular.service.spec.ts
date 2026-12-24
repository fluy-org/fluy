import { Logger } from '@nestjs/common';
import { PREFERENCIAS_NOTIFICACAO_PADRAO, type TipoAviso } from '@fluy/schema';
import { AvisoNotificacaoCelularService } from '@/modules/aviso/aviso-notificacao-celular.service';
import type { AvisoRepository } from '@/modules/aviso/aviso.repository';
import { AvisoService } from '@/modules/aviso/aviso.service';
import type { AvisoPersistido } from '@/modules/aviso/contracts';
import type { NotificacaoCelularEnvioService } from '@/modules/notificacao-celular/notificacao-celular-envio.service';
import type { NotificacaoCelularService } from '@/modules/notificacao-celular/notificacao-celular.service';

jest.mock('@/modules/aviso/aviso.repository', () => ({
  AvisoRepository: class {},
}));
jest.mock('@/modules/cliente/cliente.service', () => ({
  ClienteService: class {},
}));
jest.mock('@/modules/salao/salao-consulta.service', () => ({
  SalaoConsultaService: class {},
}));
jest.mock(
  '@/modules/notificacao-celular/notificacao-celular-envio.service',
  () => ({ NotificacaoCelularEnvioService: class {} }),
);
jest.mock('@/modules/notificacao-celular/notificacao-celular.service', () => ({
  NotificacaoCelularService: class {},
}));

describe('AvisoNotificacaoCelularService', () => {
  const estaDisponivel = jest.fn();
  const enviar = jest.fn();
  const buscarPreferencias = jest.fn();
  const criarParaSalao = jest.fn();
  const service = new AvisoNotificacaoCelularService(
    { estaDisponivel, enviar } as unknown as NotificacaoCelularEnvioService,
    { buscarPreferencias } as unknown as NotificacaoCelularService,
  );
  const avisoService = new AvisoService(
    { criarParaSalao } as unknown as AvisoRepository,
    {} as never,
    {} as never,
    service,
  );
  const criarAviso = (dados: Partial<AvisoPersistido>): AvisoPersistido => ({
    id: 'aviso-1',
    salao_id: 'salao-1',
    cliente_id: null,
    usuario_salao_id: 'usuario-1',
    agendamento_id: 'agendamento-1',
    lembrete_id: null,
    tipo: 'novo_agendamento_salao',
    titulo: 'Título',
    mensagem: 'Mensagem',
    criado_em: new Date(),
    reconhecido_em: null,
    ...dados,
  });
  const TODAS_DESLIGADAS = {
    novos_agendamentos: false,
    cancelamentos: false,
    proximo_atendimento: false,
    antecedencia_min: 30,
    lembretes_do_dia: false,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    estaDisponivel.mockReturnValue(true);
    buscarPreferencias.mockResolvedValue(PREFERENCIAS_NOTIFICACAO_PADRAO);
  });

  it('envia o aviso ao dono dele, abrindo o agendamento', async () => {
    await service.notificar({
      avisos: [
        criarAviso({}),
        criarAviso({
          id: 'aviso-2',
          salao_id: 'salao-2',
          usuario_salao_id: 'usuario-2',
        }),
      ],
    });

    expect(buscarPreferencias).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      usuarioSalaoId: 'usuario-1',
    });
    expect(enviar).toHaveBeenCalledTimes(2);
    expect(enviar).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      usuarioSalaoId: 'usuario-1',
      conteudo: {
        titulo: 'Título',
        mensagem: 'Mensagem',
        rota: '/painel/agenda/agendamento-1',
        marcador: 'aviso-aviso-1',
        validadeSegundos: 86_400,
      },
    });
    expect(enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        salaoId: 'salao-2',
        usuarioSalaoId: 'usuario-2',
        conteudo: expect.objectContaining({
          marcador: 'aviso-aviso-2',
        }) as unknown,
      }),
    );
  });

  it.each([
    ['agendamento-9', '/painel/agenda/agendamento-9'],
    [null, '/painel/lembretes'],
  ])(
    'lembrete com agendamento %s abre %s',
    async (agendamentoDestinoId, rota) => {
      await service.notificar({
        avisos: [
          criarAviso({ tipo: 'lembrete_vencido', agendamento_id: null }),
        ],
        agendamentoDestinoId,
      });

      expect(enviar).toHaveBeenCalledWith(
        expect.objectContaining({
          conteudo: expect.objectContaining({ rota }) as unknown,
        }),
      );
    },
  );

  it.each<[TipoAviso, keyof typeof TODAS_DESLIGADAS]>([
    ['novo_agendamento_salao', 'novos_agendamentos'],
    ['agendamento_pago_confirmado', 'novos_agendamentos'],
    ['cancelamento_cliente_salao', 'cancelamentos'],
    ['lembrete_vencido', 'lembretes_do_dia'],
  ])(
    '%s segue só a opção %s e o aviso continua no sino',
    async (tipo, opcao) => {
      const avisos = [criarAviso({ tipo })];
      const input = { salaoId: 'salao-1', tipo, titulo: 't', mensagem: 'm' };
      criarParaSalao.mockResolvedValue(avisos);

      buscarPreferencias.mockResolvedValue({
        ...PREFERENCIAS_NOTIFICACAO_PADRAO,
        [opcao]: false,
      });
      await expect(avisoService.criarParaSalao(input)).resolves.toBe(avisos);
      await new Promise(setImmediate);
      expect(enviar).not.toHaveBeenCalled();

      buscarPreferencias.mockResolvedValue({
        ...TODAS_DESLIGADAS,
        [opcao]: true,
      });
      await avisoService.criarParaSalao(input);
      await new Promise(setImmediate);
      expect(enviar).toHaveBeenCalledTimes(1);
    },
  );

  it('envia pagamento após o prazo mesmo com tudo desligado', async () => {
    buscarPreferencias.mockResolvedValue(TODAS_DESLIGADAS);

    await service.notificar({
      avisos: [criarAviso({ tipo: 'pagamento_apos_prazo' })],
    });

    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it.each(['generico', 'agendamento_criado', 'tipo_futuro'])(
    'não envia %s',
    async (tipo) => {
      await service.notificar({
        avisos: [criarAviso({ tipo: tipo as TipoAviso })],
      });

      expect(enviar).not.toHaveBeenCalled();
    },
  );

  it('não consulta opções sem as chaves VAPID', async () => {
    estaDisponivel.mockReturnValue(false);

    await service.notificar({ avisos: [criarAviso({})] });

    expect(buscarPreferencias).not.toHaveBeenCalled();
    expect(enviar).not.toHaveBeenCalled();
  });

  it('push lento ou com falha não afeta a criação do aviso', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const avisos = [criarAviso({}), criarAviso({ id: 'aviso-2' })];
    const input = {
      salaoId: 'salao-1',
      tipo: 'novo_agendamento_salao' as const,
      titulo: 't',
      mensagem: 'm',
    };
    criarParaSalao.mockResolvedValue(avisos);

    enviar.mockReturnValue(new Promise(() => undefined));
    await expect(avisoService.criarParaSalao(input)).resolves.toBe(avisos);

    enviar.mockResolvedValue(undefined);
    buscarPreferencias.mockRejectedValueOnce(new Error('Falha no banco.'));
    enviar.mockClear();
    await expect(avisoService.criarParaSalao(input)).resolves.toBe(avisos);
    await new Promise(setImmediate);
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
  });
});
