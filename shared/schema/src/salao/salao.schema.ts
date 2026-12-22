import { z } from "zod";
import {
  LIMITE_MINIMO_SUBDOMINIO,
  LIMITE_SUBDOMINIO,
} from "./salao.constants.js";
import { FUSOS_HORARIOS_BRASIL, UFS_BRASIL } from "./salao.enums.js";
import {
  FORMA_PAGAMENTO_OFFLINE,
  MODALIDADE_COBRANCA_ONLINE,
} from "../configuracao_salao/configuracao_salao.enums.js";
import { whatsappInternacionalSchema } from "../whatsapp/whatsapp.schema.js";

const MENSAGEM_SUBDOMINIO_INVALIDO = `Use de ${LIMITE_MINIMO_SUBDOMINIO} a ${LIMITE_SUBDOMINIO} caracteres minúsculos, números ou hífens.`;

const subdominioSchema = z
  .string()
  .min(LIMITE_MINIMO_SUBDOMINIO, MENSAGEM_SUBDOMINIO_INVALIDO)
  .max(LIMITE_SUBDOMINIO, MENSAGEM_SUBDOMINIO_INVALIDO)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, MENSAGEM_SUBDOMINIO_INVALIDO);

const contatoWhatsappSchema = whatsappInternacionalSchema;

function textoObrigatorioSchema(mensagem: string) {
  return z.string().refine((valor) => valor.trim().length > 0, mensagem);
}

const cepSchema = z
  .string()
  .overwrite((valor) => valor.replace(/\D/g, ""))
  .regex(/^\d{8}$/, "Informe um CEP válido com 8 dígitos.");

const ufSchema = z
  .string()
  .overwrite((valor) => valor.trim().toUpperCase())
  .refine(
    (valor) => (UFS_BRASIL as readonly string[]).includes(valor),
    "Informe uma UF válida.",
  );

export function formatarEnderecoSalao(dados: {
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  endereco?: string | null;
}): string {
  const logradouro = dados.logradouro?.trim();
  const numero = dados.numero?.trim();
  const complemento = dados.complemento?.trim();
  const bairro = dados.bairro?.trim();
  const cidade = dados.cidade?.trim();
  const uf = dados.uf?.trim().toUpperCase();

  if (!logradouro || !cidade || !uf) {
    return dados.endereco?.trim() ?? "";
  }

  const linhaPrincipal = [
    numero ? `${logradouro}, ${numero}` : logradouro,
    complemento || null,
  ]
    .filter(Boolean)
    .join(", ");

  const localidade = `${cidade}/${uf}`;

  return [linhaPrincipal, bairro || null, localidade]
    .filter(Boolean)
    .join(" · ");
}

export const criarSalaoSchema = z
  .object({
    nome: textoObrigatorioSchema("Revise o nome do salão.").max(
      200,
      "Revise o nome do salão.",
    ),
    subdominio: subdominioSchema,
    contato_whatsapp: contatoWhatsappSchema,
    cep: cepSchema,
    logradouro: textoObrigatorioSchema("Informe a rua ou avenida.").max(
      200,
      "Use no máximo 200 caracteres no endereço.",
    ),
    numero: textoObrigatorioSchema("Informe o número.").max(
      20,
      "Use no máximo 20 caracteres no número.",
    ),
    complemento: z
      .string()
      .max(100, "Use no máximo 100 caracteres no complemento.")
      .nullable()
      .optional(),
    bairro: textoObrigatorioSchema("Informe o bairro.").max(
      100,
      "Use no máximo 100 caracteres no bairro.",
    ),
    cidade: textoObrigatorioSchema("Informe a cidade.").max(
      100,
      "Use no máximo 100 caracteres na cidade.",
    ),
    uf: ufSchema,
    fuso_horario: z.enum(FUSOS_HORARIOS_BRASIL, {
      error: "Selecione o horário da sua cidade.",
    }),
  })
  .meta({ id: "CriarSalao" });

export const atualizarSalaoSchema = criarSalaoSchema
  .partial()
  .refine((dados) => Object.keys(dados).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  })
  .meta({ id: "AtualizarSalao" });

export const salaoResponseSchema = z
  .object({
    id: z.uuid(),
    nome: z.string(),
    subdominio: subdominioSchema,
    contato_whatsapp: contatoWhatsappSchema,
    endereco: z.string(),
    cep: z.string().nullable(),
    logradouro: z.string().nullable(),
    numero: z.string().nullable(),
    complemento: z.string().nullable(),
    bairro: z.string().nullable(),
    cidade: z.string().nullable(),
    uf: z.string().nullable(),
    fuso_horario: z.enum(FUSOS_HORARIOS_BRASIL),
    criado_em: z.iso.datetime(),
  })
  .meta({ id: "SalaoResponse" });

export const salaoPublicoResponseSchema = salaoResponseSchema
  .pick({
    nome: true,
    subdominio: true,
    contato_whatsapp: true,
    endereco: true,
    cep: true,
    logradouro: true,
    numero: true,
    complemento: true,
    bairro: true,
    cidade: true,
    uf: true,
    fuso_horario: true,
  })
  .extend({
    mensagem_confirmacao: z.string().nullable(),
    politica_atraso: z.string().nullable(),
    tolerancia_atraso_min: z.number().int().positive(),
    pagamento_online_disponivel: z.boolean(),
    modalidade_cobranca_online: z.enum(MODALIDADE_COBRANCA_ONLINE),
    pagamento_online_obrigatorio: z.boolean(),
    forma_pagamento_offline: z.enum(FORMA_PAGAMENTO_OFFLINE),
    prazo_reserva_min: z.number().int().positive(),
  })
  .meta({ id: "SalaoPublicoResponse" });

export const subdominioIndisponivelSchema = z
  .object({
    codigo: z.literal("subdominio_indisponivel"),
    sugestoes: z.array(subdominioSchema).length(3),
  })
  .meta({ id: "SubdominioIndisponivel" });

export const salaoSetupResponseSchema = z
  .object({
    tem_procedimento_ativo: z.boolean(),
    tem_disponibilidade: z.boolean(),
    tem_pix: z.boolean(),
    pagamento_configurado: z.boolean(),
    receber_pelo_site: z.boolean(),
    provedor_pagamento_ativo: z.boolean(),
    subdominio: subdominioSchema,
  })
  .meta({ id: "SalaoSetupResponse" });
