import {
  atualizarProcedimentoSchema,
  criarProcedimentoSchema,
} from '@fluy/schema';

describe('criarProcedimentoSchema', () => {
  it('não aplica política padrão em atualização parcial nem aceita PATCH vazio', () => {
    expect(atualizarProcedimentoSchema.parse({ nome: 'Novo nome' })).toEqual({ nome: 'Novo nome' });
    expect(atualizarProcedimentoSchema.safeParse({}).success).toBe(false);
    expect(atualizarProcedimentoSchema.parse({ politica_sinal: 'opcional' })).toEqual({ politica_sinal: 'opcional' });
  });
  const baseValido = {
    nome: 'Corte feminino',
    duracao_min: 60,
    preco: 100,
    tipo_sinal: 'fixo' as const,
    valor_sinal: 20,
    politica_sinal: 'obrigatorio' as const,
  };

  it('retorna mensagens em pt-BR quando campos obrigatórios são null', () => {
    const resultado = criarProcedimentoSchema.safeParse({
      ...baseValido,
      nome: null,
      duracao_min: null,
      preco: null,
      valor_sinal: null,
    });

    expect(resultado.success).toBe(false);
    if (resultado.success) return;

    const mensagensPorCampo = new Map(
      resultado.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
    );

    expect(mensagensPorCampo.get('nome')).not.toMatch(/expected string/i);
    expect(mensagensPorCampo.get('duracao_min')).not.toMatch(/expected number/i);
    expect(mensagensPorCampo.get('preco')).not.toMatch(/expected number/i);
    expect(mensagensPorCampo.get('valor_sinal')).not.toMatch(/expected number/i);
  });

  it('rejeita sinal percentual decimal, zero (com preço > 0) ou acima de 100', () => {
    const decimal = criarProcedimentoSchema.safeParse({
      ...baseValido,
      tipo_sinal: 'percentual',
      valor_sinal: 12.5,
    });
    const zero = criarProcedimentoSchema.safeParse({
      ...baseValido,
      tipo_sinal: 'percentual',
      valor_sinal: 0,
    });
    const acima = criarProcedimentoSchema.safeParse({
      ...baseValido,
      tipo_sinal: 'percentual',
      valor_sinal: 101,
    });

    expect(decimal.success).toBe(false);
    expect(zero.success).toBe(false);
    expect(acima.success).toBe(false);
  });

  it('aceita sinal percentual inteiro entre 1 e 100', () => {
    const resultado = criarProcedimentoSchema.safeParse({
      ...baseValido,
      tipo_sinal: 'percentual',
      valor_sinal: 30,
    });

    expect(resultado.success).toBe(true);
  });

  it('aceita procedimento gratuito (preço 0) com sinal 0 mesmo com tipo percentual', () => {
    const resultado = criarProcedimentoSchema.safeParse({
      ...baseValido,
      preco: 0,
      tipo_sinal: 'percentual',
      valor_sinal: 0,
    });

    expect(resultado.success).toBe(true);
  });

  it('aceita sinal fixo igual a 0 quando preço é maior que zero', () => {
    const resultado = criarProcedimentoSchema.safeParse({
      ...baseValido,
      tipo_sinal: 'fixo',
      valor_sinal: 0,
    });

    expect(resultado.success).toBe(true);
  });

  it('valida sinal no atualizarProcedimentoSchema quando campos estão presentes', () => {
    const invalido = atualizarProcedimentoSchema.safeParse({
      preco: 100,
      tipo_sinal: 'percentual',
      valor_sinal: 150,
    });

    expect(invalido.success).toBe(false);
  });
});
