import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PREFERENCIAS_NOTIFICACAO_PADRAO } from '@fluy/schema';
import type {
  AparelhoNotificacaoInput,
  AtivarAparelhoNotificacaoInput,
  AtualizarPreferenciasNotificacaoInput,
  EscopoNotificacaoCelular,
  NotificacaoCelularResultado,
  PreferenciasNotificacao,
} from '@/modules/notificacao-celular/contracts';
import { NotificacaoCelularRepository } from '@/modules/notificacao-celular/notificacao-celular.repository';
import { PUSH_PROVIDER, type PushProvider } from '@/shared/push/contracts';
import { descreverErro } from '@/shared/push/descrever-erro.utils';

@Injectable()
export class NotificacaoCelularService {
  private readonly logger = new Logger(NotificacaoCelularService.name);

  constructor(
    private readonly repository: NotificacaoCelularRepository,
    @Inject(PUSH_PROVIDER) private readonly pushProvider: PushProvider,
  ) {}

  async buscar(
    input: EscopoNotificacaoCelular,
  ): Promise<NotificacaoCelularResultado> {
    return {
      chavePublica: this.pushProvider.chavePublica,
      preferencias: await this.buscarPreferencias(input),
    };
  }

  async buscarPreferencias(
    input: EscopoNotificacaoCelular,
  ): Promise<PreferenciasNotificacao> {
    return (
      (await this.repository.buscarPreferencias(input)) ??
      PREFERENCIAS_NOTIFICACAO_PADRAO
    );
  }

  async atualizarPreferencias(
    input: AtualizarPreferenciasNotificacaoInput,
  ): Promise<PreferenciasNotificacao> {
    const preferencias = await this.repository.atualizarPreferencias(input);

    if (!preferencias) {
      throw new NotFoundException('Usuário do salão não encontrado.');
    }

    return preferencias;
  }

  async ativarAparelho(input: AtivarAparelhoNotificacaoInput): Promise<void> {
    if (this.pushProvider.chavePublica === null) {
      throw new ServiceUnavailableException(
        'As notificações no celular ainda não estão disponíveis.',
      );
    }

    await this.protegerEndereco(this.repository.substituirAparelho(input));
  }

  possuiAparelho(input: AparelhoNotificacaoInput): Promise<boolean> {
    return this.protegerEndereco(this.repository.possuiAparelho(input));
  }

  desativarAparelho(input: AparelhoNotificacaoInput): Promise<void> {
    return this.protegerEndereco(this.repository.removerAparelho(input));
  }

  // O filtro global registra o erro inteiro, e o do banco traz os parâmetros
  // da query, com o endereço e as chaves do aparelho.
  private async protegerEndereco<T>(operacao: Promise<T>): Promise<T> {
    try {
      return await operacao;
    } catch (erro) {
      this.logger.error(
        `Falha ao acessar aparelho de notificação (${descreverErro(erro)}).`,
      );
      throw new InternalServerErrorException();
    }
  }
}
