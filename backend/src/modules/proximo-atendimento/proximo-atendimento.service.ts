import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificacaoCelularEnvioService } from '@/modules/notificacao-celular/notificacao-celular-envio.service';
import type { EnvioProximoAtendimentoReservado } from '@/modules/proximo-atendimento/contracts';
import {
  LIMITE_ENVIOS_POR_LOTE,
  LIMITE_ENVIOS_SIMULTANEOS,
} from '@/modules/proximo-atendimento/proximo-atendimento-data';
import { montarConteudoProximoAtendimento } from '@/modules/proximo-atendimento/proximo-atendimento-utils';
import { ProximoAtendimentoRepository } from '@/modules/proximo-atendimento/proximo-atendimento.repository';

type Relogio = () => Date;

@Injectable()
export class ProximoAtendimentoService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ProximoAtendimentoService.name);

  constructor(
    private readonly proximoAtendimentoRepository: ProximoAtendimentoRepository,
    private readonly notificacaoCelularEnvioService: NotificacaoCelularEnvioService,
  ) {}

  // Sem `await`: um serviço de push lento não pode segurar a subida da API.
  onApplicationBootstrap(): void {
    void this.processarComSeguranca();
  }

  @Cron(CronExpression.EVERY_MINUTE, {
    name: 'notificar-proximo-atendimento',
    waitForCompletion: true,
  })
  async processarAgendamento(): Promise<void> {
    await this.processarComSeguranca();
  }

  // Recebe o relógio, e não um instante, porque um lote grande pode levar
  // tempo e a mensagem diz quanto falta de verdade.
  async processar(relogio: Relogio = () => new Date()): Promise<void> {
    if (!this.notificacaoCelularEnvioService.estaDisponivel()) {
      return;
    }

    const emAndamento = new Set<Promise<void>>();

    try {
      // Só o lote vazio encerra: com outro servidor reservando ao mesmo tempo,
      // um lote incompleto não significa que acabou.
      for (;;) {
        const envios = await this.proximoAtendimentoRepository.reservarEnvios({
          agora: relogio(),
          limite: LIMITE_ENVIOS_POR_LOTE,
        });

        if (envios.length === 0) {
          return;
        }

        for (const envio of envios) {
          if (emAndamento.size >= LIMITE_ENVIOS_SIMULTANEOS) {
            await Promise.race(emAndamento);
          }

          const tarefa = this.enviar({ envio, relogio }).finally(() =>
            emAndamento.delete(tarefa),
          );
          emAndamento.add(tarefa);
        }
      }
    } finally {
      await Promise.all(emAndamento);
    }
  }

  private async enviar({
    envio,
    relogio,
  }: {
    envio: EnvioProximoAtendimentoReservado;
    relogio: Relogio;
  }): Promise<void> {
    try {
      const agora = relogio();

      if (envio.inicioEm <= agora) {
        return;
      }

      await this.notificacaoCelularEnvioService.enviar({
        salaoId: envio.salaoId,
        usuarioSalaoId: envio.usuarioSalaoId,
        conteudo: montarConteudoProximoAtendimento({ envio, agora }),
      });
    } catch (erro) {
      this.logger.error(
        `Falha ao avisar o próximo atendimento ${envio.agendamentoId}.`,
        erro,
      );
    }
  }

  private async processarComSeguranca(): Promise<void> {
    try {
      await this.processar();
    } catch (erro) {
      this.logger.error('Falha ao processar próximos atendimentos.', erro);
    }
  }
}
