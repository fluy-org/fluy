import { z } from 'zod';
import {
  normalizarWhatsappInternacional,
  whatsappInternacionalSchema,
} from '../whatsapp/whatsapp.schema.js';
import {
  ANTECEDENCIA_MAX_DIAS_LIMITES,
  ANTECEDENCIA_MIN_HORAS_LIMITES,
  GRANULARIDADE_MIN_LIMITES,
  PRAZO_RESERVA_MIN_LIMITES,
  TOLERANCIA_ATRASO_MIN_LIMITES,
} from './configuracao_salao.constants.js';
import {
  FORMA_PAGAMENTO_OFFLINE,
  MODALIDADE_COBRANCA_ONLINE,
  TIPO_CHAVE_PIX,
  type TipoChavePix,
} from './configuracao_salao.enums.js';

function numeroComLimitesSchema({
  min,
  max,
  unidade,
}: {
  min: number;
  max: number;
  unidade: string;
}) {
  return z
    .number({ error: 'Informe um valor numérico.' })
    .int('Informe um valor inteiro.')
    .min(min, `Informe um valor de pelo menos ${min} ${unidade}.`)
    .max(max, `Informe um valor de no máximo ${max} ${unidade}.`);
}

const numeroPositivoSchema = z
  .number({ error: 'Informe um valor numérico.' })
  .int('Informe um valor inteiro.')
  .positive('Informe um valor maior que zero.');

const textoOpcionalSchema = z
  .string({ error: 'Informe um texto válido.' })
  .refine((valor) => valor.trim().length > 0, 'Informe um texto válido.');

function validarCpfDigitos(digitos: string): boolean {
  if (!/^\d{11}$/.test(digitos) || /^(\d)\1{10}$/.test(digitos)) {
    return false;
  }

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += Number(digitos.charAt(i)) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== Number(digitos.charAt(9))) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += Number(digitos.charAt(i)) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  return resto === Number(digitos.charAt(10));
}

function validarCnpjDigitos(digitos: string): boolean {
  if (!/^\d{14}$/.test(digitos) || /^(\d)\1{13}$/.test(digitos)) {
    return false;
  }

  const calcularDigito = (base: string, pesos: number[]) => {
    const soma = pesos.reduce(
      (acc, peso, index) => acc + Number(base.charAt(index)) * peso,
      0,
    );
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  const primeiro = calcularDigito(
    digitos.slice(0, 12),
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  if (primeiro !== Number(digitos.charAt(12))) return false;

  const segundo = calcularDigito(
    digitos.slice(0, 13),
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  return segundo === Number(digitos.charAt(13));
}

export function normalizarChavePix({
  tipo_chave,
  chave,
}: {
  tipo_chave: TipoChavePix;
  chave: string;
}): string {
  const limpa = chave.trim();

  switch (tipo_chave) {
    case 'cpf':
    case 'cnpj':
      return limpa.replace(/\D/g, '');
    case 'email':
    case 'aleatoria':
      return limpa.toLowerCase();
    case 'telefone':
      return normalizarWhatsappInternacional(limpa);
  }
}

export function validarChavePixPorTipo({
  tipo_chave,
  chave,
}: {
  tipo_chave: TipoChavePix;
  chave: string;
}): string | null {
  const normalizada = normalizarChavePix({ tipo_chave, chave });

  if (!normalizada) {
    return 'Informe a chave Pix.';
  }

  switch (tipo_chave) {
    case 'cpf':
      return validarCpfDigitos(normalizada)
        ? null
        : 'Informe um CPF válido com 11 dígitos.';
    case 'cnpj':
      return validarCnpjDigitos(normalizada)
        ? null
        : 'Informe um CNPJ válido com 14 dígitos.';
    case 'email':
      return z.email().safeParse(normalizada).success
        ? null
        : 'Informe um e-mail válido.';
    case 'telefone':
      return whatsappInternacionalSchema.safeParse(normalizada).success
        ? null
        : 'Informe um celular válido com DDD.';
    case 'aleatoria':
      return z.uuid().safeParse(normalizada).success
        ? null
        : 'Informe uma chave aleatória válida no formato UUID.';
  }
}

const camposAtualizarConfiguracaoSalao = {
  granularidade_min: numeroComLimitesSchema({
    ...GRANULARIDADE_MIN_LIMITES,
    unidade: 'minutos',
  }),
  prazo_reserva_min: numeroComLimitesSchema({
    ...PRAZO_RESERVA_MIN_LIMITES,
    unidade: 'minutos',
  }),
  tolerancia_atraso_min: numeroComLimitesSchema({
    ...TOLERANCIA_ATRASO_MIN_LIMITES,
    unidade: 'minutos',
  }),
  antecedencia_min_horas: numeroComLimitesSchema({
    ...ANTECEDENCIA_MIN_HORAS_LIMITES,
    unidade: 'horas',
  }),
  antecedencia_max_dias: numeroComLimitesSchema({
    ...ANTECEDENCIA_MAX_DIAS_LIMITES,
    unidade: 'dias',
  }),
  mensagem_confirmacao: textoOpcionalSchema.nullable(),
  politica_atraso: textoOpcionalSchema.nullable(),
};

export const atualizarConfiguracaoSalaoSchema = z
  .object(camposAtualizarConfiguracaoSalao)
  .partial()
  .refine((dados) => Object.keys(dados).length > 0, {
    message: 'Informe ao menos um campo para atualizar a configuração.',
  })
  .meta({ id: 'AtualizarConfiguracaoSalao' });

export const configuracaoSalaoResponseSchema = z
  .object({
    granularidade_min: numeroPositivoSchema,
    prazo_reserva_min: numeroPositivoSchema,
    tolerancia_atraso_min: numeroPositivoSchema,
    antecedencia_min_horas: numeroPositivoSchema,
    antecedencia_max_dias: numeroPositivoSchema,
    mensagem_confirmacao: z.string().nullable(),
    politica_atraso: z.string().nullable(),
  })
  .meta({ id: 'ConfiguracaoSalaoResponse' });

const camposRecebimentoPixBase = {
  tipo_chave: z.enum(TIPO_CHAVE_PIX, {
    error: 'Selecione um tipo de chave válido.',
  }),
  chave: z
    .string({ error: 'Informe a chave Pix.' })
    .trim()
    .min(1, 'Informe a chave Pix.')
    .max(200, 'Use no máximo 200 caracteres na chave Pix.'),
  nome_recebedor: z
    .string({ error: 'Informe o nome do recebedor.' })
    .trim()
    .min(1, 'Informe o nome do recebedor.')
    .max(200, 'Use no máximo 200 caracteres no nome do recebedor.'),
};

export const atualizarRecebimentoPixSchema = z
  .object(camposRecebimentoPixBase)
  .strict()
  .overwrite((dados) => ({
    ...dados,
    chave: normalizarChavePix({
      tipo_chave: dados.tipo_chave,
      chave: dados.chave,
    }),
    nome_recebedor: dados.nome_recebedor.trim(),
  }))
  .superRefine((dados, ctx) => {
    const erroChave = validarChavePixPorTipo({
      tipo_chave: dados.tipo_chave,
      chave: dados.chave,
    });

    if (erroChave) {
      ctx.addIssue({
        code: 'custom',
        path: ['chave'],
        message: erroChave,
      });
    }
  })
  .meta({ id: 'AtualizarRecebimentoPix' });

export const recebimentoPixResponseSchema = z
  .object({
    ...camposRecebimentoPixBase,
    atualizado_em: z.iso.datetime(),
  })
  .meta({ id: 'RecebimentoPixResponse' });

export const atualizarPagamentosSalaoSchema = z
  .object({
    receber_pelo_site: z.boolean({
      error: 'Informe se deseja receber pagamentos pelo site.',
    }),
    modalidade_cobranca_online: z.enum(MODALIDADE_COBRANCA_ONLINE, {
      error: 'Selecione o que deseja cobrar pelo site.',
    }),
    pagamento_online_obrigatorio: z.boolean({
      error: 'Informe se o pagamento pelo site é obrigatório.',
    }),
    forma_pagamento_offline: z.enum(FORMA_PAGAMENTO_OFFLINE, {
      error: 'Selecione como suas clientes pagam fora do site.',
    }),
    pix: atualizarRecebimentoPixSchema.nullable().optional(),
  })
  .strict()
  .meta({ id: 'AtualizarPagamentosSalao' });

export const pagamentosSalaoResponseSchema = z
  .object({
    receber_pelo_site: z.boolean(),
    modalidade_cobranca_online: z.enum(MODALIDADE_COBRANCA_ONLINE),
    pagamento_online_obrigatorio: z.boolean(),
    forma_pagamento_offline: z.enum(FORMA_PAGAMENTO_OFFLINE),
    pagamento_configurado_em: z.iso.datetime().nullable(),
    provedor_pagamento_ativo: z.boolean(),
    pix: recebimentoPixResponseSchema.nullable(),
  })
  .meta({ id: 'PagamentosSalaoResponse' });
