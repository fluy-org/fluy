import {
  toAgendamentoDetalheResponse,
  toAgendamentoPublicoDetalheResponse,
} from '@/modules/agendamento/agendamento.mapper';
import type { AgendamentoDetalheResultado } from '@/modules/agendamento/contracts';

describe('AgendamentoMapper', () => {
  it('nao expoe anexos internos no detalhe publico', () => {
    const resposta = toAgendamentoPublicoDetalheResponse(
      criarAgendamentoDetalhe(),
    );

    expect(resposta).not.toHaveProperty('quantidade_anexos');
    expect(resposta).not.toHaveProperty('anexos');
  });

  it('mapeia pagamento_no_salao e valor_pago no detalhe publico e privado', () => {
    const detalhe = criarAgendamentoDetalhe({
      pagamento_no_salao: true,
      valorPago: '35.00',
    });

    const respostaPublica = toAgendamentoPublicoDetalheResponse(detalhe);
    expect(respostaPublica).toMatchObject({
      pagamento_no_salao: true,
      valor_pago: 35,
    });

    const respostaPrivada = toAgendamentoDetalheResponse(detalhe);
    expect(respostaPrivada).toMatchObject({
      pagamento_no_salao: true,
      valor_pago: 35,
    });
  });

  it('mapeia expira_em e desfecho no detalhe privado', () => {
    const expiraEm = new Date('2026-10-06T11:30:00.000Z');
    const ocorreuEm = new Date('2026-10-06T12:45:00.000Z');
    const detalhe = criarAgendamentoDetalhe({
      estado: 'concluido',
      expira_em: expiraEm,
      desfecho: {
        ocorreu_em: ocorreuEm,
        motivo: null,
        cancelado_por: null,
        forma_pagamento: 'pix_pessoal',
        valor_recebido_conclusao: '50.00',
      },
    });

    const resposta = toAgendamentoDetalheResponse(detalhe);

    expect(resposta.expira_em).toBe('2026-10-06T11:30:00.000Z');
    expect(resposta.desfecho).toEqual({
      ocorreu_em: '2026-10-06T12:45:00.000Z',
      motivo: null,
      cancelado_por: null,
      forma_pagamento: 'pix_pessoal',
      valor_recebido_conclusao: 50,
    });
  });
});

function criarAgendamentoDetalhe(
  override: Partial<AgendamentoDetalheResultado> = {},
): AgendamentoDetalheResultado {
  return {
    id: 'b94a24a5-5036-43ba-af8a-f2128fd63bed',
    salao_id: '46df3565-f773-4744-aa61-c84950ed37ba',
    profissional_id: '3330fa1b-a83c-4f9d-8517-2779cf271a26',
    cliente_id: 'f8fd9eae-8ea2-4df5-a321-e46621b28a4d',
    procedimento_id: '413f4c24-2308-464f-93c8-67557267d6e0',
    sessao_cliente_id: null,
    inicio_em: new Date('2026-10-06T12:00:00.000Z'),
    duracao_min: 60,
    preco_total: '100.00',
    valor_sinal: '0.00',
    estado: 'agendado',
    expira_em: null,
    pagamento_no_salao: false,
    criado_em: new Date('2026-10-01T12:00:00.000Z'),
    cliente: {
      id: 'f8fd9eae-8ea2-4df5-a321-e46621b28a4d',
      nome: 'Cliente',
      whatsapp: '11999999999',
    },
    procedimento: {
      id: '413f4c24-2308-464f-93c8-67557267d6e0',
      nome: 'Procedimento',
      periodo_manutencao_dias: null,
    },
    pagamentos: [],
    quantidade_anexos: 2,
    tem_imagens_referencia: true,
    tem_observacoes: false,
    valorPago: '0.00',
    valorPendente: '100.00',
    acoesPermitidas: [],
    avisos: [],
    fusoHorario: 'America/Sao_Paulo',
    remarcado_vezes: 0,
    ...override,
  };
}
