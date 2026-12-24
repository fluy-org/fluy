import { Module } from '@nestjs/common';
import { NotificacaoCelularModule } from '@/modules/notificacao-celular/notificacao-celular.module';

@Module({ imports: [NotificacaoCelularModule] })
export class ProximoAtendimentoModule {}
