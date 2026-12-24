import { Injectable, Logger } from '@nestjs/common';
import {
  OPCAO_NOTIFICACAO_POR_TIPO_AVISO,
  VALIDADE_NOTIFICACAO_AVISO_SEGUNDOS,
} from '@/modules/aviso/aviso-data';
import type {
  AvisoPersistido,
  NotificarAvisosNoCelularInput,
} from '@/modules/aviso/contracts';
import { NotificacaoCelularEnvioService } from '@/modules/notificacao-celular/notificacao-celular-envio.service';
import { NotificacaoCelularService } from '@/modules/notificacao-celular/notificacao-celular.service';
import { descreverErro } from '@/shared/push/descrever-erro.utils';

@Injectable()
export class AvisoNotificacaoCelularService {
  private readonly logger = new Logger(AvisoNotificacaoCelularService.name);

  constructor(
    private readonly envioService: NotificacaoCelularEnvioService,
    private readonly notificacaoCelularService: NotificacaoCelularService,
  ) {}

  // Nunca rejeita: quem chama não espera o resultado.
  async notificar({
    avisos,
    agendamentoDestinoId,
  }: NotificarAvisosNoCelularInput): Promise<void> {
    await Promise.all(
      avisos.map(async (aviso) => {
        try {
          await this.notificarAviso({ aviso, agendamentoDestinoId });
        } catch (erro) {
          this.logger.error(
            `Falha ao notificar aviso no celular (${descreverErro(erro)}).`,
          );
        }
      }),
    );
  }

  private async notificarAviso({
    aviso,
    agendamentoDestinoId,
  }: {
    aviso: AvisoPersistido;
    agendamentoDestinoId?: string | null;
  }): Promise<void> {
    if (!aviso.usuario_salao_id || !this.envioService.estaDisponivel()) {
      return;
    }

    const escopo = {
      salaoId: aviso.salao_id,
      usuarioSalaoId: aviso.usuario_salao_id,
    };

    if (!(await this.deveNotificar({ aviso, escopo }))) {
      return;
    }

    const agendamentoId = agendamentoDestinoId ?? aviso.agendamento_id;

    await this.envioService.enviar({
      ...escopo,
      conteudo: {
        titulo: aviso.titulo,
        mensagem: aviso.mensagem,
        rota: agendamentoId
          ? `/painel/agenda/${agendamentoId}`
          : '/painel/lembretes',
        // Um por aviso: dois agendamentos seguidos não se substituem.
        marcador: `aviso-${aviso.id}`,
        validadeSegundos: VALIDADE_NOTIFICACAO_AVISO_SEGUNDOS,
      },
    });
  }

  private async deveNotificar({
    aviso,
    escopo,
  }: {
    aviso: AvisoPersistido;
    escopo: { salaoId: string; usuarioSalaoId: string };
  }): Promise<boolean> {
    const opcao = OPCAO_NOTIFICACAO_POR_TIPO_AVISO[aviso.tipo] ?? 'nunca';

    if (opcao === 'sempre' || opcao === 'nunca') {
      return opcao === 'sempre';
    }

    const preferencias =
      await this.notificacaoCelularService.buscarPreferencias(escopo);

    return preferencias[opcao] === true;
  }
}
