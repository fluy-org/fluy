import { z } from 'zod';
import { ANTECEDENCIA_PROXIMO_ATENDIMENTO_MIN } from './preferencia_notificacao.enums.js';

const camposPreferenciasNotificacao = {
  novos_agendamentos: z.boolean(),
  cancelamentos: z.boolean(),
  proximo_atendimento: z.boolean(),
  antecedencia_min: z.literal(
    ANTECEDENCIA_PROXIMO_ATENDIMENTO_MIN,
    'Escolha uma antecedência da lista.',
  ),
  lembretes_do_dia: z.boolean(),
};

export const atualizarPreferenciasNotificacaoSchema = z
  .object(camposPreferenciasNotificacao)
  .partial()
  .strict()
  .refine((dados) => Object.keys(dados).length > 0, {
    message: 'Informe ao menos uma opção para atualizar.',
  })
  .meta({ id: 'AtualizarPreferenciasNotificacao' });

export const preferenciasNotificacaoResponseSchema = z
  .object(camposPreferenciasNotificacao)
  .meta({ id: 'PreferenciasNotificacaoResponse' });

export const notificacaoCelularResponseSchema = z
  .object({
    // `null` quando o servidor ainda não tem as chaves de envio configuradas.
    chave_publica: z.string().nullable(),
    preferencias: z.object(camposPreferenciasNotificacao),
  })
  .meta({ id: 'NotificacaoCelularResponse' });
