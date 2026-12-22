import type {
  SalaoPublicoResponseDto,
  SalaoResponseDto,
  SalaoSetupResponseDto,
} from '@fluy/schema';
import type {
  SalaoConsultado,
  SalaoSetupConsultado,
} from '@/modules/salao/contracts';
import type { SalaoConfiguracaoPersistida } from '@/modules/salao-configuracao/contracts';

export function toSalaoAtualResponse(
  salao: SalaoConsultado,
): SalaoResponseDto {
  return {
    id: salao.id,
    nome: salao.nome,
    subdominio: salao.subdominio,
    contato_whatsapp: salao.contato_whatsapp,
    endereco: salao.endereco,
    cep: salao.cep,
    logradouro: salao.logradouro,
    numero: salao.numero,
    complemento: salao.complemento,
    bairro: salao.bairro,
    cidade: salao.cidade,
    uf: salao.uf,
    fuso_horario: salao.fuso_horario,
    criado_em: salao.criado_em.toISOString(),
  };
}

export function toSalaoSetupResponse(
  setup: SalaoSetupConsultado,
): SalaoSetupResponseDto {
  return {
    tem_procedimento_ativo: setup.temProcedimentoAtivo,
    tem_disponibilidade: setup.temDisponibilidade,
    tem_pix: setup.temPix,
    pagamento_configurado: setup.pagamentoConfigurado,
    receber_pelo_site: setup.receberPeloSite,
    provedor_pagamento_ativo: setup.provedorPagamentoAtivo,
    subdominio: setup.subdominio,
  };
}

export function toSalaoPublicoResponse({
  salao,
  configuracao,
  pagamentoOnlineDisponivel,
}: {
  salao: SalaoConsultado;
  configuracao: SalaoConfiguracaoPersistida;
  pagamentoOnlineDisponivel: boolean;
}): SalaoPublicoResponseDto {
  return {
    nome: salao.nome,
    subdominio: salao.subdominio,
    contato_whatsapp: salao.contato_whatsapp,
    endereco: salao.endereco,
    cep: salao.cep,
    logradouro: salao.logradouro,
    numero: salao.numero,
    complemento: salao.complemento,
    bairro: salao.bairro,
    cidade: salao.cidade,
    uf: salao.uf,
    fuso_horario: salao.fuso_horario,
    mensagem_confirmacao: configuracao.mensagem_confirmacao,
    politica_atraso: configuracao.politica_atraso,
    tolerancia_atraso_min: configuracao.tolerancia_atraso_min,
    pagamento_online_disponivel: pagamentoOnlineDisponivel,
    modalidade_cobranca_online: configuracao.modalidade_cobranca_online,
    pagamento_online_obrigatorio: configuracao.pagamento_online_obrigatorio,
    forma_pagamento_offline: configuracao.forma_pagamento_offline,
    prazo_reserva_min: configuracao.prazo_reserva_min,
  };
}
