import type { AtualizarPagamentosSalaoDto } from '@fluy/schema';
import type { SalaoConfiguracaoPersistida } from '@/modules/salao-configuracao/contracts/salao-configuracao.types';

export type DadosAtualizarPagamentosSalao = AtualizarPagamentosSalaoDto;

export type PagamentosSalaoResultado = {
  configuracao: SalaoConfiguracaoPersistida;
  provedorPagamentoAtivo: boolean;
};
