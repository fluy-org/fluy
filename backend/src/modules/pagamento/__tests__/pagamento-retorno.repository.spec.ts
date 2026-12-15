import { agendamento, cobrancaGateway } from '@fluy/schema';
import { PagamentoRepository } from '@/modules/pagamento/pagamento.repository';

describe('Consulta pública de retorno do pagamento', () => {
  const limit = jest.fn();
  const chain = { innerJoin: jest.fn(), where: jest.fn(), limit };
  chain.innerJoin.mockReturnValue(chain);
  chain.where.mockReturnValue(chain);
  const select = jest.fn(() => ({ from: () => chain }));
  const repository = new PagamentoRepository({ select } as never);

  it.each([false, true])(
    'expõe estado da reserva e divergência %s sem dados pessoais',
    async (divergencia) => {
      limit.mockResolvedValueOnce([
        {
          status: 'confirmada',
          estadoReserva: 'reservado',
          divergencia,
          agendamentoId: 'reserva',
          nomeSalao: 'Salão',
          subdominio: 'salao',
          nomeProcedimento: 'Corte',
        },
      ]);
      const retorno = await repository.buscarRetornoPorIdentificador({
        identificadorPagamento: 'externo',
        provedor: 'efi',
      });
      expect(select).toHaveBeenCalledWith(
        expect.objectContaining({
          estadoReserva: agendamento.estado,
          divergencia: cobrancaGateway.divergencia,
        }),
      );
      expect(retorno).toEqual({
        encontrado: true,
        reserva_id: 'reserva',
        status: 'confirmada',
        reserva: { id: 'reserva', estado: 'reservado' },
        situacao: divergencia ? 'confirmado_apos_expiracao' : 'normal',
        procedimento: { nome: 'Corte' },
        salao: { nome: 'Salão', subdominio: 'salao' },
      });
    },
  );

  it('não confirma identificador desconhecido', async () => {
    limit.mockResolvedValueOnce([]);
    expect(
      await repository.buscarRetornoPorIdentificador({
        identificadorPagamento: 'desconhecido',
      }),
    ).toEqual({ encontrado: false });
  });
});
