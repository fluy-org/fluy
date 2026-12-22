import type { PagamentosSalaoResponseDto } from '@fluy/schema';
import type { PagamentosSalaoResultado } from '@/modules/salao-configuracao/contracts';
import { temPixCompleto } from '@/modules/salao-configuracao/pagamento-regra.utils';

export function toPagamentosSalaoResponse({
  configuracao,
  provedorPagamentoAtivo,
}: PagamentosSalaoResultado): PagamentosSalaoResponseDto {
  const pixCompleto = temPixCompleto(configuracao);

  return {
    receber_pelo_site: configuracao.receber_pelo_site,
    modalidade_cobranca_online: configuracao.modalidade_cobranca_online,
    pagamento_online_obrigatorio: configuracao.pagamento_online_obrigatorio,
    forma_pagamento_offline: configuracao.forma_pagamento_offline,
    pagamento_configurado_em: configuracao.pagamento_configurado_em
      ? configuracao.pagamento_configurado_em.toISOString()
      : null,
    provedor_pagamento_ativo: provedorPagamentoAtivo,
    pix: pixCompleto
      ? {
          tipo_chave:
            configuracao.pix_tipo_chave as NonNullable<
              PagamentosSalaoResponseDto['pix']
            >['tipo_chave'],
          chave: configuracao.pix_chave!,
          nome_recebedor: configuracao.pix_nome_recebedor!,
          atualizado_em: configuracao.pix_atualizado_em!.toISOString(),
        }
      : null,
  };
}
