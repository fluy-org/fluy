import { Logger } from '@nestjs/common';
import type { AparelhoNotificacaoPersistido } from '@/modules/notificacao-celular/contracts';
import { NotificacaoCelularEnvioService } from '@/modules/notificacao-celular/notificacao-celular-envio.service';
import type { NotificacaoCelularRepository } from '@/modules/notificacao-celular/notificacao-celular.repository';
import type { EnviarPushInput, PushProvider } from '@/shared/push/contracts';

jest.mock(
  '@/modules/notificacao-celular/notificacao-celular.repository',
  () => ({ NotificacaoCelularRepository: class {} }),
);

describe('NotificacaoCelularEnvioService', () => {
  const listarAparelhos = jest.fn();
  const removerAparelhoMorto = jest.fn();
  const enviarPush = jest.fn<Promise<unknown>, [EnviarPushInput]>();
  const criarService = (chavePublica: string | null = 'publica') =>
    new NotificacaoCelularEnvioService(
      {
        listarAparelhos,
        removerAparelhoMorto,
      } as unknown as NotificacaoCelularRepository,
      { chavePublica, enviar: enviarPush } as unknown as PushProvider,
    );
  const criarAparelho = (id: string): AparelhoNotificacaoPersistido => ({
    id,
    salao_id: 'salao-1',
    usuario_salao_id: 'usuario-1',
    endereco: `https://fcm.googleapis.com/${id}`,
    chave_p256dh: `p256dh-${id}`,
    chave_auth: `auth-${id}`,
    criado_em: new Date(),
    atualizado_em: new Date(),
  });
  const input = {
    salaoId: 'salao-1',
    usuarioSalaoId: 'usuario-1',
    conteudo: {
      titulo: 'Novo agendamento',
      mensagem: 'Ana agendou Corte.',
      rota: '/painel/agenda/agendamento-1',
      marcador: 'aviso-1',
      validadeSegundos: 60,
    },
  };
  let error: jest.SpyInstance;

  beforeEach(() => {
    jest.resetAllMocks();
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  it('não consulta aparelhos sem as chaves VAPID', async () => {
    const service = criarService(null);

    expect(service.estaDisponivel()).toBe(false);
    await service.enviar(input);
    expect(listarAparelhos).not.toHaveBeenCalled();
    expect(enviarPush).not.toHaveBeenCalled();
  });

  it('envia a todos os aparelhos da pessoa naquele salão no formato do service worker', async () => {
    listarAparelhos.mockResolvedValue([criarAparelho('a'), criarAparelho('b')]);
    enviarPush.mockResolvedValue('enviado');

    await criarService().enviar(input);

    expect(listarAparelhos).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      usuarioSalaoId: 'usuario-1',
    });
    expect(enviarPush).toHaveBeenCalledTimes(2);
    const envio = enviarPush.mock.calls[0][0];
    expect(envio).toMatchObject({
      endereco: 'https://fcm.googleapis.com/a',
      chaves: { p256dh: 'p256dh-a', auth: 'auth-a' },
      validadeSegundos: 60,
    });
    expect(JSON.parse(envio.corpo)).toEqual({
      notification: {
        title: 'Novo agendamento',
        body: 'Ana agendou Corte.',
        icon: '/assets/icon/fluy-icon-192.png',
        badge: '/assets/icon/fluy-badge-96.png',
        lang: 'pt-BR',
        tag: 'aviso-1',
        renotify: true,
        data: {
          onActionClick: {
            default: {
              operation: 'navigateLastFocusedOrOpen',
              url: '/painel/agenda/agendamento-1',
            },
          },
        },
      },
    });
    expect(removerAparelhoMorto).not.toHaveBeenCalled();
  });

  it('corta texto longo sem partir emoji nem passar do limite do push', async () => {
    listarAparelhos.mockResolvedValue([criarAparelho('a')]);
    enviarPush.mockResolvedValue('enviado');

    await criarService().enviar({
      ...input,
      conteudo: {
        ...input.conteudo,
        titulo: '💇'.repeat(500),
        mensagem: '\u0001'.repeat(5000),
      },
    });

    const { corpo } = enviarPush.mock.calls[0][0];
    expect(Buffer.byteLength(corpo)).toBeLessThan(3900);
    expect(JSON.parse(corpo)).toMatchObject({
      notification: { title: `${'💇'.repeat(99)}…` },
    });
  });

  it('remove só o aparelho com inscrição morta', async () => {
    const morto = criarAparelho('morto');
    listarAparelhos.mockResolvedValue([
      criarAparelho('vivo'),
      morto,
      criarAparelho('instavel'),
    ]);
    enviarPush
      .mockResolvedValueOnce('enviado')
      .mockResolvedValueOnce('inscricao_morta')
      .mockResolvedValueOnce('falha');

    await criarService().enviar(input);

    expect(removerAparelhoMorto).toHaveBeenCalledTimes(1);
    expect(removerAparelhoMorto).toHaveBeenCalledWith(morto);
  });

  it('nunca rejeita e não registra o endereço', async () => {
    const erro = new Error('params: https://fcm.googleapis.com/a');
    listarAparelhos.mockRejectedValueOnce(erro);
    await expect(criarService().enviar(input)).resolves.toBeUndefined();

    listarAparelhos.mockResolvedValue([criarAparelho('a'), criarAparelho('b')]);
    enviarPush.mockRejectedValueOnce(erro);
    enviarPush.mockResolvedValueOnce('inscricao_morta');
    removerAparelhoMorto.mockRejectedValue(erro);
    await expect(criarService().enviar(input)).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(error.mock.calls)).not.toContain('googleapis');
  });
});
