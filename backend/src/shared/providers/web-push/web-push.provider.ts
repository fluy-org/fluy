import { Agent } from 'node:https';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sendNotification } from 'web-push';
import type { Env } from '@/config/env.schema';
import type {
  EnviarPushInput,
  PushProvider,
  ResultadoEnvioPush,
} from '@/shared/push/contracts';
import { descreverErro } from '@/shared/push/descrever-erro.utils';

const TEMPO_LIMITE_MS = 10_000;
const STATUS_INSCRICAO_MORTA = [404, 410];

@Injectable()
export class WebPushProvider implements PushProvider {
  readonly chavePublica: string | null;
  private readonly chavePrivada: string | null;
  private readonly contato: string;
  private readonly logger = new Logger(WebPushProvider.name);

  constructor(config: ConfigService<Env, true>) {
    this.chavePublica = config.get('VAPID_PUBLIC_KEY', { infer: true }) ?? null;
    this.chavePrivada =
      config.get('VAPID_PRIVATE_KEY', { infer: true }) ?? null;
    this.contato = config.get('VAPID_SUBJECT', { infer: true });
  }

  async enviar({
    endereco,
    chaves,
    corpo,
    validadeSegundos,
  }: EnviarPushInput): Promise<ResultadoEnvioPush> {
    if (!this.chavePublica || !this.chavePrivada) {
      return 'falha';
    }

    // Um agente por envio: destruí-lo é o jeito de encerrar a conexão, que o
    // SDK não expõe.
    const agente = new Agent();
    let temporizador: NodeJS.Timeout | undefined;

    try {
      // O `timeout` do SDK conta só inatividade: uma resposta a conta-gotas
      // nunca o dispararia.
      const tempoEsgotado = new Promise<never>((_resolve, reject) => {
        temporizador = setTimeout(
          () => reject(Object.assign(new Error(), { code: 'TEMPO_ESGOTADO' })),
          TEMPO_LIMITE_MS,
        );
      });

      await Promise.race([
        sendNotification({ endpoint: endereco, keys: chaves }, corpo, {
          vapidDetails: {
            subject: this.contato,
            publicKey: this.chavePublica,
            privateKey: this.chavePrivada,
          },
          TTL: Math.max(0, Math.floor(validadeSegundos)),
          urgency: 'high',
          agent: agente,
        }),
        tempoEsgotado,
      ]);

      return 'enviado';
    } catch (erro) {
      const status = (erro as { statusCode?: unknown } | null)?.statusCode;

      if (STATUS_INSCRICAO_MORTA.some((morta) => morta === status)) {
        return 'inscricao_morta';
      }

      this.logger.warn(
        `Falha ao enviar notificação ao celular (${descreverErro(erro)}).`,
      );
      return 'falha';
    } finally {
      clearTimeout(temporizador);
      agente.destroy();
    }
  }
}
