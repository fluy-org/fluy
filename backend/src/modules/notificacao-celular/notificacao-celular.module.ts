import { Module } from '@nestjs/common';
import { NotificacaoCelularEnvioService } from '@/modules/notificacao-celular/notificacao-celular-envio.service';

@Module({
  providers: [NotificacaoCelularEnvioService],
  exports: [NotificacaoCelularEnvioService],
})
export class NotificacaoCelularModule {}
