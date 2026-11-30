import {
  formatarWhatsappInternacional,
  normalizarWhatsappInternacional,
  whatsappInternacionalSchema,
} from '@fluy/schema';

describe('whatsappInternacionalSchema', () => {
  describe('normalizarWhatsappInternacional', () => {
    it('adiciona +55 quando recebe 11 dígitos de celular sem código do país', () => {
      expect(normalizarWhatsappInternacional('11987654321')).toBe(
        '+5511987654321',
      );
    });

    it('adiciona +55 quando recebe 10 dígitos de telefone fixo sem código do país', () => {
      expect(normalizarWhatsappInternacional('1134567890')).toBe(
        '+551134567890',
      );
    });

    it('normaliza entrada com 55 inicial de 13 dígitos (celular) para +55', () => {
      expect(normalizarWhatsappInternacional('5511987654321')).toBe(
        '+5511987654321',
      );
    });

    it('normaliza entrada com 55 inicial de 12 dígitos (fixo) para +55', () => {
      expect(normalizarWhatsappInternacional('551134567890')).toBe(
        '+551134567890',
      );
    });

    it('normaliza número colado com +55, espaços e hífen', () => {
      expect(normalizarWhatsappInternacional('+55 11 98765-4321')).toBe(
        '+5511987654321',
      );
    });

    it('normaliza número colado com máscara (11) 98765-4321', () => {
      expect(normalizarWhatsappInternacional('(11) 98765-4321')).toBe(
        '+5511987654321',
      );
    });

    it('preserva prefixo + como internacional quando informado explicitamente', () => {
      expect(normalizarWhatsappInternacional('+1 415 555 2671')).toBe(
        '+14155552671',
      );
    });
  });

  describe('validação do schema', () => {
    it.each([
      ['11987654321', '+5511987654321'],
      ['5511987654321', '+5511987654321'],
      ['+55 11 98765-4321', '+5511987654321'],
      ['(11) 98765-4321', '+5511987654321'],
      ['1134567890', '+551134567890'],
      ['551134567890', '+551134567890'],
      ['(11) 3456-7890', '+551134567890'],
      ['55999999999', '+5555999999999'],
      ['5532221234', '+555532221234'],
    ])('aceita e normaliza %s para %s', (entrada, esperado) => {
      const resultado = whatsappInternacionalSchema.safeParse(entrada);
      expect(resultado.success).toBe(true);
      if (resultado.success) {
        expect(resultado.data).toBe(esperado);
      }
    });

    it.each([
      '',
      '+1',
      '+55',
      '11999999',
      '119999999',
      '(11) 9999-999',
      '+55 11 9999-999',
    ])('recusa número incompleto %s com mensagem clara sem DDI', (entrada) => {
      const resultado = whatsappInternacionalSchema.safeParse(entrada);
      expect(resultado.success).toBe(false);
      if (!resultado.success) {
        const mensagem = resultado.error.issues[0]?.message ?? '';
        expect(mensagem).toBe(
          'Confira o número: faltam dígitos. Use DDD + número.',
        );
        expect(mensagem.toLowerCase()).not.toContain('ddi');
      }
    });

    it.each([
      '01987654321',
      '11887654321',
      '1112345678',
      '+14155552671',
    ])('recusa número fora do padrão brasileiro %s sem mencionar DDI', (entrada) => {
      const resultado = whatsappInternacionalSchema.safeParse(entrada);
      expect(resultado.success).toBe(false);
      if (!resultado.success) {
        const mensagem = resultado.error.issues[0]?.message ?? '';
        expect(mensagem.length).toBeGreaterThan(0);
        expect(mensagem.toLowerCase()).not.toContain('ddi');
      }
    });
  });

  describe('formatarWhatsappInternacional', () => {
    it('formata celular brasileiro em E.164', () => {
      expect(formatarWhatsappInternacional('+5511987654321')).toBe(
        '+55 (11) 98765-4321',
      );
    });

    it('formata fixo brasileiro em E.164', () => {
      expect(formatarWhatsappInternacional('+551134567890')).toBe(
        '+55 (11) 3456-7890',
      );
    });
  });
});
