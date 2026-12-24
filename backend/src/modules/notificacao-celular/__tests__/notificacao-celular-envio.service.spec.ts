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
  const buscarAparelho = jest.fn();
  const enviarPush = jest.fn<Promise<unknown>, [EnviarPushInput]>();
  const criarService = (chavePublica: string | null = 'publica') =>
    new NotificacaoCelularEnvioService(
      {
        listarAparelhos,
        removerAparelhoMorto,
        buscarAparelho,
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
              operation: 'openWindow',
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

  describe('com mais envios do que o limite', () => {
    const liberacoes: ((resultado: string) => void)[] = [];
    const esvaziar = () => jest.advanceTimersByTimeAsync(0);

    beforeEach(() => {
      jest.useFakeTimers();
      liberacoes.length = 0;
      enviarPush.mockImplementation(
        () => new Promise((resolve) => liberacoes.push(resolve)),
      );
      buscarAparelho.mockImplementation(({ endereco }: { endereco: string }) =>
        Promise.resolve(criarAparelho(endereco.split('/').pop()!)),
      );
    });

    afterEach(() => jest.useRealTimers());

    it('divide as 20 vagas entre todas as notificações', async () => {
      listarAparelhos.mockResolvedValue([
        criarAparelho('a'),
        criarAparelho('b'),
        criarAparelho('c'),
      ]);
      const service = criarService();
      const envios = Promise.all(
        Array.from({ length: 10 }, () => service.enviar(input)),
      );

      await esvaziar();
      expect(enviarPush).toHaveBeenCalledTimes(20);

      liberacoes[0]('enviado');
      liberacoes[1]('falha');
      await esvaziar();
      expect(enviarPush).toHaveBeenCalledTimes(22);

      while (liberacoes.length) {
        liberacoes.splice(0).forEach((liberar) => liberar('enviado'));
        await esvaziar();
      }
      await envios;
      expect(enviarPush).toHaveBeenCalledTimes(30);

      const outro = service.enviar(input);
      await esvaziar();
      expect(enviarPush).toHaveBeenCalledTimes(33);
      liberacoes.forEach((liberar) => liberar('enviado'));
      await outro;
    });

    const ocuparVagas = async (service: NotificacaoCelularEnvioService) => {
      listarAparelhos.mockResolvedValueOnce(
        Array.from({ length: 20 }, (_, i) => criarAparelho(`ocupa-${i}`)),
      );
      void service.enviar(input);
      await esvaziar();
      listarAparelhos.mockResolvedValueOnce([criarAparelho('fila')]);
      const naFila = service.enviar(input);
      await esvaziar();
      enviarPush.mockClear();

      return { naFila };
    };

    it('descarta o que venceu na fila', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      const { naFila } = await ocuparVagas(criarService());

      await jest.advanceTimersByTimeAsync(60_000);
      liberacoes[0]('enviado');
      await naFila;

      expect(enviarPush).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledTimes(1);
    });

    it('desconta da validade o tempo de fila', async () => {
      const { naFila } = await ocuparVagas(criarService());

      await jest.advanceTimersByTimeAsync(45_000);
      liberacoes[0]('enviado');
      await esvaziar();

      expect(enviarPush).toHaveBeenCalledWith(
        expect.objectContaining({ validadeSegundos: 15 }),
      );
      liberacoes.forEach((liberar) => liberar('enviado'));
      await naFila;
    });

    it('não envia se o aparelho deixou a conta enquanto esperava', async () => {
      buscarAparelho.mockResolvedValue(undefined);
      const { naFila } = await ocuparVagas(criarService());

      await esvaziar();
      liberacoes[0]('enviado');
      await naFila;

      expect(buscarAparelho).toHaveBeenCalledWith({
        salaoId: 'salao-1',
        usuarioSalaoId: 'usuario-1',
        endereco: 'https://fcm.googleapis.com/fila',
      });
      expect(enviarPush).not.toHaveBeenCalled();
    });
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
