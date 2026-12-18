jest.mock('@fluy/schema', () => ({ LIMITE_SUBDOMINIO: 63 }));

import { gerarSugestaoSubdominio } from '@/modules/salao-onboarding/salao-onboarding-utils';

describe('salao-onboarding-utils', () => {
  it('gera sugestao simples adicionando o sufixo numerico', () => {
    expect(gerarSugestaoSubdominio('salao-da-ana', 2)).toBe('salao-da-ana-2');
  });

  it('respeita o limite e remove hifens ao truncar a base', () => {
    const sugestao = gerarSugestaoSubdominio(`${'a'.repeat(61)}--`, 12);

    expect(sugestao).toHaveLength(63);
    expect(sugestao).toMatch(/[^-]-12$/);
  });
});
