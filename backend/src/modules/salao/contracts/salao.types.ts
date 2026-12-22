import type { AtualizarSalaoDto, salao } from '@fluy/schema';

export type SalaoConsultado = Pick<
  typeof salao.$inferSelect,
  | 'id'
  | 'nome'
  | 'subdominio'
  | 'contato_whatsapp'
  | 'endereco'
  | 'cep'
  | 'logradouro'
  | 'numero'
  | 'complemento'
  | 'bairro'
  | 'cidade'
  | 'uf'
  | 'fuso_horario'
  | 'criado_em'
>;

export type SalaoSetupConsultado = {
  temProcedimentoAtivo: boolean;
  temDisponibilidade: boolean;
  temPix: boolean;
  pagamentoConfigurado: boolean;
  receberPeloSite: boolean;
  provedorPagamentoAtivo: boolean;
  subdominio: string;
};

export type AtualizarSalaoPersistenciaInput = AtualizarSalaoDto & {
  endereco?: string;
};
