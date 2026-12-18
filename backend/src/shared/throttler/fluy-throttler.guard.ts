import { Injectable, type ExecutionContext } from '@nestjs/common';
import { normalizarWhatsappInternacional } from '@fluy/schema';
import {
  ThrottlerGuard,
  type ThrottlerLimitDetail,
  type ThrottlerRequest,
} from '@nestjs/throttler';

const PREFIXO_LIMITE_IDENTIFICACAO = 'identificacao_';
// Chave de metadata gravada por @Throttle; a biblioteca não a exporta.
const METADATA_LIMITE = 'THROTTLER:LIMIT';

@Injectable()
export class FluyThrottlerGuard extends ThrottlerGuard {
  // O Nest aplica todo throttler nomeado a todas as rotas. Os de identificação
  // são restritos demais para o uso normal e só valem onde foram declarados.
  protected override async handleRequest(
    requestProps: ThrottlerRequest,
  ): Promise<boolean> {
    const { context, throttler } = requestProps;
    const nome = throttler.name ?? 'default';

    if (
      nome.startsWith(PREFIXO_LIMITE_IDENTIFICACAO) &&
      this.reflector.getAllAndOverride(METADATA_LIMITE + nome, [
        context.getHandler(),
        context.getClass(),
      ]) === undefined
    ) {
      return true;
    }

    return super.handleRequest(requestProps);
  }

  protected override async getErrorMessage(
    _context: ExecutionContext,
    throttlerLimitDetail: ThrottlerLimitDetail,
  ): Promise<string> {
    if (
      throttlerLimitDetail.key.includes('identificacao') ||
      throttlerLimitDetail.tracker.includes('identificacao')
    ) {
      return 'Muitas tentativas de identificação. Aguarde alguns instantes e tente novamente.';
    }

    return 'Muitas requisições. Aguarde alguns instantes e tente novamente.';
  }

  protected override generateKey(
    context: ExecutionContext,
    suffix: string,
    name: string,
  ): string {
    if (name === 'identificacao_whatsapp') {
      const { req } = this.getRequestResponse(context);
      const whatsapp = req.body?.whatsapp;
      if (typeof whatsapp === 'string' && whatsapp.trim()) {
        return `identificacao_whatsapp-${normalizarWhatsappInternacional(whatsapp)}`;
      }
    }

    return super.generateKey(context, suffix, name);
  }
}
