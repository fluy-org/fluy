const sendNotification = jest.fn();

jest.mock('web-push', () => ({
  sendNotification: (...args: unknown[]): unknown => sendNotification(...args),
}));

import type { Agent } from 'node:https';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '@/config/env.schema';
import { WebPushProvider } from '@/shared/providers/web-push/web-push.provider';

describe('WebPushProvider', () => {
  const endereco = 'https://fcm.googleapis.com/fcm/send/endereco-secreto';
  const input = {
    endereco,
    chaves: { p256dh: 'p256dh-secreta', auth: 'auth-secreta' },
    corpo: '{}',
    validadeSegundos: 90.7,
  };
  const chavesVapid = {
    VAPID_PUBLIC_KEY: 'publica',
    VAPID_PRIVATE_KEY: 'privada',
  };
  const criarProvider = (env: Partial<Env>) =>
    new WebPushProvider({
      get: (chave: keyof Env) =>
        ({ VAPID_SUBJECT: 'https://fluy.test', ...env })[chave],
    } as unknown as ConfigService<Env, true>);
  let warn: jest.SpyInstance;

  beforeEach(() => {
    jest.resetAllMocks();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => jest.useRealTimers());

  it('não envia nada sem as chaves VAPID', async () => {
    const provider = criarProvider({});

    expect(provider.chavePublica).toBeNull();
    await expect(provider.enviar(input)).resolves.toBe('falha');
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it('envia com urgência alta e validade inteira', async () => {
    sendNotification.mockResolvedValue({ statusCode: 201 });
    const provider = criarProvider(chavesVapid);

    expect(provider.chavePublica).toBe('publica');
    await expect(provider.enviar(input)).resolves.toBe('enviado');
    expect(sendNotification).toHaveBeenCalledWith(
      { endpoint: endereco, keys: input.chaves },
      '{}',
      expect.objectContaining({
        TTL: 90,
        urgency: 'high',
        vapidDetails: {
          subject: 'https://fluy.test',
          publicKey: 'publica',
          privateKey: 'privada',
        },
      }),
    );
  });

  it.each([404, 410])('trata %i como inscrição morta', async (statusCode) => {
    sendNotification.mockRejectedValue({ statusCode, endpoint: endereco });

    await expect(criarProvider(chavesVapid).enviar(input)).resolves.toBe(
      'inscricao_morta',
    );
  });

  it.each([
    [
      { statusCode: 403, endpoint: endereco, body: 'corpo-secreto' },
      'status 403',
    ],
    [Object.assign(new Error(endereco), { code: 'ECONNRESET' }), 'ECONNRESET'],
    [new Error(input.chaves.auth), 'Error'],
  ])(
    'registra a falha sem endereço, chaves nem o erro cru',
    async (erro, esperado) => {
      sendNotification.mockRejectedValue(erro);

      await expect(criarProvider(chavesVapid).enviar(input)).resolves.toBe(
        'falha',
      );
      expect(warn).toHaveBeenCalledTimes(1);
      const registro = JSON.stringify(warn.mock.calls);
      expect(registro).toContain(esperado);
      expect(registro).not.toMatch(/secret/);
    },
  );

  it('desiste e encerra a conexão quando o serviço de push não responde', async () => {
    jest.useFakeTimers();
    let encerrada: jest.SpyInstance | undefined;
    sendNotification.mockImplementation(
      (_inscricao: unknown, _corpo: unknown, opcoes: { agent: Agent }) => {
        encerrada = jest.spyOn(opcoes.agent, 'destroy');
        return new Promise(() => undefined);
      },
    );

    const resultado = criarProvider(chavesVapid).enviar(input);
    await jest.advanceTimersByTimeAsync(10_000);

    await expect(resultado).resolves.toBe('falha');
    expect(encerrada).toHaveBeenCalled();
  });
});
