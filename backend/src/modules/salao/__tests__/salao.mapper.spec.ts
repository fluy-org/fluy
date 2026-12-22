import type {
  SalaoConsultado,
  SalaoSetupConsultado,
} from '@/modules/salao/contracts';
import {
  toSalaoAtualResponse,
  toSalaoPublicoResponse,
  toSalaoSetupResponse,
} from '@/modules/salao/salao.mapper';

describe('salao.mapper', () => {
  describe('toSalaoAtualResponse', () => {
    it('mapeia o salao autenticado e serializa a data em ISO', () => {
      const salao = {
        id: '00000000-0000-4000-8000-000000000001',
        nome: 'Salão da Ana',
        subdominio: 'salao-da-ana',
        contato_whatsapp: '5511999999999',
        endereco: 'Rua das Flores, 1',
        cep: '01001000',
        logradouro: 'Rua das Flores',
        numero: '1',
        complemento: null,
        bairro: 'Centro',
        cidade: 'São Paulo',
        uf: 'SP',
        fuso_horario: 'America/Sao_Paulo',
        criado_em: new Date('2026-10-22T12:30:00.000Z'),
      } satisfies SalaoConsultado;

      expect(toSalaoAtualResponse(salao)).toEqual({
        ...salao,
        criado_em: '2026-10-22T12:30:00.000Z',
      });
    });
  });

  describe('toSalaoSetupResponse', () => {
    it('mapeia o setup do salao para o contrato HTTP', () => {
      const setup: SalaoSetupConsultado = {
        temProcedimentoAtivo: true,
        temDisponibilidade: false,
        temPix: true,
        pagamentoConfigurado: true,
        receberPeloSite: true,
        provedorPagamentoAtivo: true,
        subdominio: 'salao-da-ana',
      };

      expect(toSalaoSetupResponse(setup)).toEqual({
        tem_procedimento_ativo: true,
        tem_disponibilidade: false,
        tem_pix: true,
        pagamento_configurado: true,
        receber_pelo_site: true,
        provedor_pagamento_ativo: true,
        subdominio: 'salao-da-ana',
      });
    });
  });

  describe('toSalaoPublicoResponse', () => {
    it('expõe o fuso do salão para apresentar os instantes do checkout', () => {
      expect(
        toSalaoPublicoResponse({
          salao: {
            nome: 'Salão',
            subdominio: 'salao',
            contato_whatsapp: '+5511999999999',
            endereco: 'Rua A',
            fuso_horario: 'America/Manaus',
          } as never,
          configuracao: {
            mensagem_confirmacao: null,
            politica_atraso: null,
            tolerancia_atraso_min: 15,
            prazo_reserva_min: 20,
            modalidade_cobranca_online: 'sinal',
            pagamento_online_obrigatorio: true,
            forma_pagamento_offline: 'no_salao',
          } as never,
          pagamentoOnlineDisponivel: true,
        }),
      ).toMatchObject({
        fuso_horario: 'America/Manaus',
        pagamento_online_disponivel: true,
        prazo_reserva_min: 20,
      });
    });
  });
});
