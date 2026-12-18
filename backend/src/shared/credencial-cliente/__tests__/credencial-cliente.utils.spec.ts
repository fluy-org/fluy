import { BadRequestException } from '@nestjs/common';
import {
  consultarAgendamentoPublicoQuerySchema,
  consultarPagamentoPixQuerySchema,
  listarAgendamentosPublicosQuerySchema,
  listarAvisosPublicosQuerySchema,
} from '@fluy/schema';
import { exigirCredencialCliente } from '@/shared/credencial-cliente/credencial-cliente.utils';

const CREDENCIAL = 'd2e01b24-224b-4d4b-9fc7-a7da9733aa88';

describe('exigirCredencialCliente', () => {
  it('usa o cabeçalho e aceita a query como alternativa', () => {
    expect(exigirCredencialCliente({ cabecalho: CREDENCIAL })).toBe(CREDENCIAL);
    expect(exigirCredencialCliente({ query: CREDENCIAL })).toBe(CREDENCIAL);
  });

  it.each([undefined, '', 'nao-e-uuid'])('recusa %p', (cabecalho) => {
    expect(() => exigirCredencialCliente({ cabecalho })).toThrow(
      BadRequestException,
    );
  });

  it('as consultas públicas não exigem a credencial na URL', () => {
    for (const schema of [
      consultarAgendamentoPublicoQuerySchema,
      consultarPagamentoPixQuerySchema,
      listarAgendamentosPublicosQuerySchema,
      listarAvisosPublicosQuerySchema,
    ]) {
      expect(schema.safeParse({}).success).toBe(true);
    }
  });
});
