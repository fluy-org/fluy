import { Module } from '@nestjs/common';
import { SalaoAtualizacaoService } from '@/modules/salao/salao-atualizacao.service';
import { SalaoConsultaService } from '@/modules/salao/salao-consulta.service';
import { SalaoAtualController } from '@/modules/salao/salao-atual.controller';
import { SalaoPublicoController } from '@/modules/salao/salao-publico.controller';
import { SalaoRepository } from '@/modules/salao/salao.repository';
import { SalaoConfiguracaoModule } from '@/modules/salao-configuracao/salao-configuracao.module';

@Module({
  imports: [SalaoConfiguracaoModule],
  controllers: [SalaoAtualController, SalaoPublicoController],
  providers: [SalaoConsultaService, SalaoAtualizacaoService, SalaoRepository],
  exports: [SalaoConsultaService],
})
export class SalaoModule {}
