import { Inject, Injectable, Logger } from '@nestjs/common';
import type {
  AparelhoNotificacaoPersistido,
  EnviarNotificacaoCelularInput,
} from '@/modules/notificacao-celular/contracts';
import { LimitadorConcorrencia } from '@/modules/notificacao-celular/limitador-concorrencia';
import { LIMITE_ENVIOS_SIMULTANEOS } from '@/modules/notificacao-celular/notificacao-celular-data';
import { montarCorpoNotificacao } from '@/modules/notificacao-celular/notificacao-celular-utils';
import { NotificacaoCelularRepository } from '@/modules/notificacao-celular/notificacao-celular.repository';
import { PUSH_PROVIDER, type PushProvider } from '@/shared/push/contracts';
import { descreverErro } from '@/shared/push/descrever-erro.utils';

@Injectable()
export class NotificacaoCelularEnvioService {
  private readonly logger = new Logger(NotificacaoCelularEnvioService.name);
  private readonly limitador = new LimitadorConcorrencia(
    LIMITE_ENVIOS_SIMULTANEOS,
  );

  constructor(
    private readonly repository: NotificacaoCelularRepository,
    @Inject(PUSH_PROVIDER) private readonly pushProvider: PushProvider,
  ) {}

  estaDisponivel(): boolean {
    return this.pushProvider.chavePublica !== null;
  }

  // Entrega a todos os aparelhos da pessoa naquele salão, sem olhar as
  // preferências. Nunca rejeita.
  async enviar({
    salaoId,
    usuarioSalaoId,
    conteudo,
  }: EnviarNotificacaoCelularInput): Promise<void> {
    if (!this.estaDisponivel()) {
      return;
    }

    const expiraEm = Date.now() + conteudo.validadeSegundos * 1000;

    try {
      const aparelhos = await this.repository.listarAparelhos({
        salaoId,
        usuarioSalaoId,
      });
      const corpo = montarCorpoNotificacao(conteudo);

      await Promise.all(
        aparelhos.map((aparelho) =>
          this.limitador.executar(({ esperou }) =>
            this.enviarParaAparelho({ aparelho, corpo, expiraEm, esperou }),
          ),
        ),
      );
    } catch (erro) {
      this.registrarFalha(erro);
    }
  }

  private async enviarParaAparelho({
    aparelho: aparelhoListado,
    corpo,
    expiraEm,
    esperou,
  }: {
    aparelho: AparelhoNotificacaoPersistido;
    corpo: string;
    expiraEm: number;
    esperou: boolean;
  }): Promise<void> {
    try {
      if (esperou && Date.now() >= expiraEm) {
        this.logger.warn('Notificação no celular descartada: venceu na fila.');
        return;
      }

      // Na fila, o aparelho pode ter sido desativado ou trocado de conta, e
      // receberia dados de outro salão.
      const aparelho = esperou
        ? await this.repository.buscarAparelho({
            salaoId: aparelhoListado.salao_id,
            usuarioSalaoId: aparelhoListado.usuario_salao_id,
            endereco: aparelhoListado.endereco,
          })
        : aparelhoListado;

      if (!aparelho) {
        return;
      }

      const resultado = await this.pushProvider.enviar({
        endereco: aparelho.endereco,
        chaves: { p256dh: aparelho.chave_p256dh, auth: aparelho.chave_auth },
        corpo,
        validadeSegundos: Math.max(
          0,
          Math.ceil((expiraEm - Date.now()) / 1000),
        ),
      });

      if (resultado === 'inscricao_morta') {
        await this.repository.removerAparelhoMorto(aparelho);
      }
    } catch (erro) {
      this.registrarFalha(erro);
    }
  }

  private registrarFalha(erro: unknown): void {
    this.logger.error(
      `Falha ao processar notificação no celular (${descreverErro(erro)}).`,
    );
  }
}
