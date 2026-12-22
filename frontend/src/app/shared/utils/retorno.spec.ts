import { validarRetorno } from './retorno';

describe('validarRetorno', () => {
  it('aceita caminhos internos do painel', () => {
    expect(validarRetorno('/painel/primeiros-passos')).toBe(
      '/painel/primeiros-passos',
    );
    expect(validarRetorno('/painel/configuracao?aba=pagina')).toBe(
      '/painel/configuracao?aba=pagina',
    );
  });

  it('recusa destinos externos ou fora do painel', () => {
    for (const valor of [
      null,
      '',
      'https://exemplo.com',
      '//exemplo.com',
      '/painel//exemplo.com',
      '/login',
      '/painel/../login',
      'javascript:alert(1)',
    ]) {
      expect(validarRetorno(valor)).toBeNull();
    }
  });
});
