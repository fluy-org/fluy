import { z } from "zod";
import { imagemProcedimentoInputSchema } from "../imagem_procedimento/imagem_procedimento.schema.js";
import { POLITICA_SINAL, TIPO_SINAL } from "./procedimento.enums.js";
import { PERIODO_MANUTENCAO_MAXIMO_DIAS } from "./procedimento.constants.js";

const MENSAGEM_NOME_INVALIDO = "Informe o nome do procedimento.";
const MENSAGEM_VALOR_INVALIDO = "Informe um valor com até duas casas decimais.";
const LIMITE_INTEIRO_POSTGRES = 2_147_483_647;

const textoObrigatorioSchema = z
  .string({ error: MENSAGEM_NOME_INVALIDO })
  .refine((valor) => valor.trim().length > 0, MENSAGEM_NOME_INVALIDO);

const criarValorMonetarioSchema = (mensagemObrigatorio: string) =>
  z
    .number({ error: mensagemObrigatorio })
    .nonnegative("Informe um valor maior ou igual a zero.")
    .refine(
      (valor) => valor === Number(valor.toFixed(2)),
      MENSAGEM_VALOR_INVALIDO,
    );

const camposCriarProcedimento = {
  nome: textoObrigatorioSchema.max(200, MENSAGEM_NOME_INVALIDO),
  descricao: z.string().optional(),
  info_pre_procedimento: z.string().optional(),
  duracao_min: z
    .number({ error: "Informe a duração do procedimento." })
    .int("Informe a duração em minutos inteiros.")
    .positive("Informe uma duração maior que zero.")
    .max(
      LIMITE_INTEIRO_POSTGRES,
      "Informe uma duração dentro do limite aceito.",
    ),
  preco: criarValorMonetarioSchema("Informe o preço do procedimento."),
  tipo_sinal: z.enum(TIPO_SINAL),
  valor_sinal: criarValorMonetarioSchema("Informe o valor do sinal."),
  politica_sinal: z.enum(POLITICA_SINAL).default("obrigatorio"),
  imagem: imagemProcedimentoInputSchema.optional(),
  periodo_manutencao_dias: z
    .number({ error: "Informe o período de manutenção em dias." })
    .int("Informe o período em dias inteiros.")
    .positive("Informe um período maior que zero.")
    .max(
      PERIODO_MANUTENCAO_MAXIMO_DIAS,
      `Informe um período de até ${PERIODO_MANUTENCAO_MAXIMO_DIAS} dias.`,
    )
    .optional(),
};

const dadosCriarProcedimentoSchema = z.object(camposCriarProcedimento);

export const criarProcedimentoSchema = dadosCriarProcedimentoSchema
  .superRefine(validarSinal)
  .meta({ id: "CriarProcedimento" });

export const atualizarProcedimentoSchema = z
  .object({
    ...camposCriarProcedimento,
    politica_sinal: z.enum(POLITICA_SINAL).optional(),
    descricao: z.string().nullable().optional(),
    info_pre_procedimento: z.string().nullable().optional(),
    periodo_manutencao_dias: z
      .number({ error: "Informe o período de manutenção em dias." })
      .int("Informe o período em dias inteiros.")
      .positive("Informe um período maior que zero.")
      .max(
        PERIODO_MANUTENCAO_MAXIMO_DIAS,
        `Informe um período de até ${PERIODO_MANUTENCAO_MAXIMO_DIAS} dias.`,
      )
      .nullable()
      .optional(),
    ativo: z.boolean().optional(),
  })
  .partial()
  .refine((dados) => Object.keys(dados).length > 0, {
    message: "Informe ao menos um campo para atualizar o procedimento.",
  })
  .superRefine((dados, contexto) => {
    if (
      dados.tipo_sinal !== undefined &&
      dados.valor_sinal !== undefined &&
      dados.preco !== undefined
    ) {
      validarSinal(
        {
          tipo_sinal: dados.tipo_sinal,
          valor_sinal: dados.valor_sinal,
          preco: dados.preco,
        },
        contexto,
      );
    }
  })
  .meta({ id: "AtualizarProcedimento" });

export const procedimentoResponseSchema = z
  .object({
    id: z.uuid(),
    nome: z.string(),
    descricao: z.string().nullable(),
    info_pre_procedimento: z.string().nullable(),
    duracao_min: z.number().int().positive(),
    preco: z.number().nonnegative(),
    tipo_sinal: z.enum(TIPO_SINAL),
    valor_sinal: z.number().nonnegative(),
    politica_sinal: z.enum(POLITICA_SINAL),
    periodo_manutencao_dias: z.number().int().positive().nullable(),
    imagem_url: z.url().nullable(),
    ativo: z.boolean(),
    criado_em: z.iso.datetime(),
  })
  .meta({ id: "ProcedimentoResponse" });

export const procedimentoPublicoResponseSchema = z
  .object({
    id: z.uuid(),
    nome: z.string(),
    descricao: z.string().nullable(),
    info_pre_procedimento: z.string().nullable(),
    duracao_min: z.number().int().positive(),
    preco: z.number().nonnegative(),
    tipo_sinal: z.enum(TIPO_SINAL),
    valor_sinal: z.number().nonnegative(),
    politica_sinal: z.enum(POLITICA_SINAL),
    imagem_url: z.url().nullable(),
  })
  .meta({ id: "ProcedimentoPublicoResponse" });

function validarSinal(
  dados: Pick<
    z.infer<typeof dadosCriarProcedimentoSchema>,
    "tipo_sinal" | "valor_sinal" | "preco"
  >,
  contexto: z.RefinementCtx,
) {
  if (dados.tipo_sinal === "percentual") {
    if (dados.valor_sinal > 100) {
      contexto.addIssue({
        code: "custom",
        path: ["valor_sinal"],
        message: "O sinal percentual deve ser de no máximo 100%.",
      });
    } else if (
      dados.preco > 0 &&
      (!Number.isInteger(dados.valor_sinal) || dados.valor_sinal < 1)
    ) {
      contexto.addIssue({
        code: "custom",
        path: ["valor_sinal"],
        message: "Informe um percentual inteiro de 1 a 100.",
      });
    }
  }

  if (
    dados.tipo_sinal === "fixo" &&
    dados.preco > 0 &&
    dados.valor_sinal > dados.preco
  ) {
    contexto.addIssue({
      code: "custom",
      path: ["valor_sinal"],
      message: "O sinal fixo não pode ser maior que o preço.",
    });
  }
}
