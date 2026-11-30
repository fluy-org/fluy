import type { TipoChavePix } from '@fluy/schema';

export const ROTULOS_TIPO_CHAVE_PIX: Record<TipoChavePix, string> = {
  cpf: 'CPF',
  cnpj: 'CNPJ',
  email: 'E-mail',
  telefone: 'Celular',
  aleatoria: 'Chave aleatória',
};

export const PLACEHOLDERS_TIPO_CHAVE_PIX: Record<TipoChavePix, string> = {
  cpf: '000.000.000-00',
  cnpj: '00.000.000/0000-00',
  email: 'contato@seusalao.com.br',
  telefone: '(11) 99999-9999',
  aleatoria: '00000000-0000-0000-0000-000000000000',
};

export const EXEMPLOS_TIPO_CHAVE_PIX: Record<TipoChavePix, string> = {
  cpf: 'Informe os 11 dígitos do CPF.',
  cnpj: 'Informe os 14 dígitos do CNPJ.',
  email: 'Ex.: contato@seusalao.com.br',
  telefone: 'Com DDD. Ex.: (11) 98765-4321',
  aleatoria: 'Código UUID gerado pelo seu banco.',
};
