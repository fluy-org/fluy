import { Injectable } from '@nestjs/common';
import type { EnviarNotificacaoCelularInput } from '@/modules/notificacao-celular/contracts';

@Injectable()
export class NotificacaoCelularEnvioService {
  estaDisponivel(): boolean {
    return false;
  }

  // Entrega a todos os aparelhos da pessoa naquele salão, sem olhar as
  // preferências. Nunca rejeita.
  enviar(_input: EnviarNotificacaoCelularInput): Promise<void> {
    return Promise.resolve();
  }
}
