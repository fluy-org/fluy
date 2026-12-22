import { SalaoPublicoController } from '@/modules/salao/salao-publico.controller';

describe('SalaoPublicoController', () => {
  it('retorna os dados públicos do salão incluindo pagamento_online_disponivel e prazo_reserva_min', async () => {
    const salaoConsultaService = {
      buscarPorId: jest.fn().mockResolvedValue({
        id: 'salao-a',
        nome: 'Salão Teste',
        subdominio: 'salao-teste',
        contato_whatsapp: '+5511999999999',
        endereco: 'Rua A',
        fuso_horario: 'America/Sao_Paulo',
      }),
    };
    const salaoConfiguracaoService = {
      buscar: jest.fn().mockResolvedValue({
        mensagem_confirmacao: 'Bem-vinda',
        politica_atraso: '10 min',
        tolerancia_atraso_min: 10,
        prazo_reserva_min: 15,
        receber_pelo_site: true,
        modalidade_cobranca_online: 'sinal',
        pagamento_online_obrigatorio: true,
        forma_pagamento_offline: 'no_salao',
        pix_chave: 'salao@example.com',
        pix_tipo_chave: 'email',
        pix_nome_recebedor: 'Salão Teste',
        pix_atualizado_em: new Date('2026-01-01T00:00:00.000Z'),
      }),
    };
    const recebimentoPixService = {
      provedorPagamentoAtivo: jest.fn().mockReturnValue(true),
    };

    const controller = new SalaoPublicoController(
      salaoConsultaService as never,
      salaoConfiguracaoService as never,
      recebimentoPixService as never,
    );

    const resposta = await controller.buscar({ salaoId: 'salao-a' } as never);

    expect(resposta).toMatchObject({
      nome: 'Salão Teste',
      pagamento_online_disponivel: true,
      modalidade_cobranca_online: 'sinal',
      pagamento_online_obrigatorio: true,
      forma_pagamento_offline: 'no_salao',
      prazo_reserva_min: 15,
    });
    expect(recebimentoPixService.provedorPagamentoAtivo).toHaveBeenCalledTimes(1);
  });
});
