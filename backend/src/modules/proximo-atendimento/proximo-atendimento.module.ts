import { Module } from '@nestjs/common';
import { NotificacaoCelularModule } from '@/modules/notificacao-celular/notificacao-celular.module';
import { ProximoAtendimentoRepository } from '@/modules/proximo-atendimento/proximo-atendimento.repository';
import { ProximoAtendimentoService } from '@/modules/proximo-atendimento/proximo-atendimento.service';

@Module({
  imports: [NotificacaoCelularModule],
  providers: [ProximoAtendimentoRepository, ProximoAtendimentoService],
})
export class ProximoAtendimentoModule {}
