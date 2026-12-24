import { Module } from '@nestjs/common';
import { NotificacaoCelularEnvioService } from '@/modules/notificacao-celular/notificacao-celular-envio.service';
import { NotificacaoCelularController } from '@/modules/notificacao-celular/notificacao-celular.controller';
import { NotificacaoCelularRepository } from '@/modules/notificacao-celular/notificacao-celular.repository';
import { NotificacaoCelularService } from '@/modules/notificacao-celular/notificacao-celular.service';

@Module({
  controllers: [NotificacaoCelularController],
  providers: [
    NotificacaoCelularEnvioService,
    NotificacaoCelularRepository,
    NotificacaoCelularService,
  ],
  exports: [NotificacaoCelularEnvioService, NotificacaoCelularService],
})
export class NotificacaoCelularModule {}
