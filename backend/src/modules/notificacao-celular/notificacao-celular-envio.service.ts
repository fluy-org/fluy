import { Inject, Injectable, Logger } from '@nestjs/common';
import type {
  AparelhoNotificacaoPersistido,
  EnviarNotificacaoCelularInput,
} from '@/modules/notificacao-celular/contracts';
import { montarCorpoNotificacao } from '@/modules/notificacao-celular/notificacao-celular-utils';
import { NotificacaoCelularRepository } from '@/modules/notificacao-celular/notificacao-celular.repository';
import { PUSH_PROVIDER, type PushProvider } from '@/shared/push/contracts';
import { descreverErro } from '@/shared/push/descrever-erro.utils';

@Injectable()
export class NotificacaoCelularEnvioService {
  private readonly logger = new Logger(NotificacaoCelularEnvioService.name);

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

    try {
      const aparelhos = await this.repository.listarAparelhos({
        salaoId,
        usuarioSalaoId,
      });
      const corpo = montarCorpoNotificacao(conteudo);

      await Promise.all(
        aparelhos.map((aparelho) =>
          this.enviarParaAparelho({
            aparelho,
            corpo,
            validadeSegundos: conteudo.validadeSegundos,
          }),
        ),
      );
    } catch (erro) {
      this.registrarFalha(erro);
    }
  }

  private async enviarParaAparelho({
    aparelho,
    corpo,
    validadeSegundos,
  }: {
    aparelho: AparelhoNotificacaoPersistido;
    corpo: string;
    validadeSegundos: number;
  }): Promise<void> {
    try {
      const resultado = await this.pushProvider.enviar({
        endereco: aparelho.endereco,
        chaves: { p256dh: aparelho.chave_p256dh, auth: aparelho.chave_auth },
        corpo,
        validadeSegundos,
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
