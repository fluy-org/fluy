import {
  atualizarConfiguracaoSalaoSchema,
  atualizarRecebimentoPixSchema,
} from '@fluy/schema';

describe('contratos HTTP de configuração do salão e Pix', () => {
  describe('atualizarRecebimentoPixSchema', () => {
    it('aceita e normaliza CPF válido para apenas dígitos', () => {
      const resultado = atualizarRecebimentoPixSchema.safeParse({
        tipo_chave: 'cpf',
        chave: '529.982.247-25',
        nome_recebedor: 'Ana Silva',
      });

      expect(resultado.success).toBe(true);
      if (resultado.success) {
        expect(resultado.data.chave).toBe('52998224725');
      }
    });

    it('recusa CPF inválido com mensagem em pt-BR no campo chave', () => {
      const invalidos = ['111.111.111-11', '52998224726', '123456'];

      for (const chave of invalidos) {
        const resultado = atualizarRecebimentoPixSchema.safeParse({
          tipo_chave: 'cpf',
          chave,
          nome_recebedor: 'Ana Silva',
        });

        expect(resultado.success).toBe(false);
        if (!resultado.success) {
          const issue = resultado.error.issues.find(
            (i) => i.path[0] === 'chave',
          );
          expect(issue).toBeDefined();
          expect(issue?.message).not.toMatch(/expected|invalid|too small/i);
        }
      }
    });

    it('aceita e normaliza CNPJ válido para apenas dígitos', () => {
      const resultado = atualizarRecebimentoPixSchema.safeParse({
        tipo_chave: 'cnpj',
        chave: '11.222.333/0001-81',
        nome_recebedor: 'Salão Beleza LTDA',
      });

      expect(resultado.success).toBe(true);
      if (resultado.success) {
        expect(resultado.data.chave).toBe('11222333000181');
      }
    });

    it('recusa CNPJ inválido com mensagem em pt-BR no campo chave', () => {
      const invalidos = ['00.000.000/0000-00', '11.222.333/0001-82', '12345'];

      for (const chave of invalidos) {
        const resultado = atualizarRecebimentoPixSchema.safeParse({
          tipo_chave: 'cnpj',
          chave,
          nome_recebedor: 'Salão Beleza LTDA',
        });

        expect(resultado.success).toBe(false);
        if (!resultado.success) {
          const issue = resultado.error.issues.find(
            (i) => i.path[0] === 'chave',
          );
          expect(issue).toBeDefined();
        }
      }
    });

    it('aceita e normaliza e-mail válido para minúsculas', () => {
      const resultado = atualizarRecebimentoPixSchema.safeParse({
        tipo_chave: 'email',
        chave: '  Contato@Salao.com.br  ',
        nome_recebedor: 'Ana Silva',
      });

      expect(resultado.success).toBe(true);
      if (resultado.success) {
        expect(resultado.data.chave).toBe('contato@salao.com.br');
      }
    });

    it('recusa e-mail inválido no campo chave', () => {
      const resultado = atualizarRecebimentoPixSchema.safeParse({
        tipo_chave: 'email',
        chave: 'email-invalido',
        nome_recebedor: 'Ana Silva',
      });

      expect(resultado.success).toBe(false);
      if (!resultado.success) {
        expect(resultado.error.issues[0]?.path[0]).toBe('chave');
      }
    });

    it('aceita e normaliza celular para E.164', () => {
      const resultado = atualizarRecebimentoPixSchema.safeParse({
        tipo_chave: 'telefone',
        chave: '(11) 98765-4321',
        nome_recebedor: 'Ana Silva',
      });

      expect(resultado.success).toBe(true);
      if (resultado.success) {
        expect(resultado.data.chave).toBe('+5511987654321');
      }
    });

    it('recusa celular inválido no campo chave', () => {
      const resultado = atualizarRecebimentoPixSchema.safeParse({
        tipo_chave: 'telefone',
        chave: '11999',
        nome_recebedor: 'Ana Silva',
      });

      expect(resultado.success).toBe(false);
      if (!resultado.success) {
        expect(resultado.error.issues[0]?.path[0]).toBe('chave');
      }
    });

    it('aceita chave aleatória UUID válida e recusa formato inválido', () => {
      const valido = atualizarRecebimentoPixSchema.safeParse({
        tipo_chave: 'aleatoria',
        chave: ' 123E4567-E89B-42D3-A456-426614174000 ',
        nome_recebedor: 'Ana Silva',
      });

      expect(valido.success).toBe(true);
      if (valido.success) {
        expect(valido.data.chave).toBe('123e4567-e89b-42d3-a456-426614174000');
      }

      const invalido = atualizarRecebimentoPixSchema.safeParse({
        tipo_chave: 'aleatoria',
        chave: 'nao-e-uuid',
        nome_recebedor: 'Ana Silva',
      });

      expect(invalido.success).toBe(false);
      if (!invalido.success) {
        expect(invalido.error.issues[0]?.path[0]).toBe('chave');
      }
    });

    it('recusa chave e nome vazios com mensagem em pt-BR', () => {
      const resultado = atualizarRecebimentoPixSchema.safeParse({
        tipo_chave: 'email',
        chave: '   ',
        nome_recebedor: '   ',
      });

      expect(resultado.success).toBe(false);
      if (!resultado.success) {
        for (const issue of resultado.error.issues) {
          expect(issue.message).not.toMatch(/too small|expected string/i);
        }
      }
    });
  });

  describe('atualizarConfiguracaoSalaoSchema', () => {
    it('aceita valores dentro dos limites operacionais', () => {
      const resultado = atualizarConfiguracaoSalaoSchema.safeParse({
        granularidade_min: 30,
        prazo_reserva_min: 15,
        tolerancia_atraso_min: 15,
        antecedencia_min_horas: 2,
        antecedencia_max_dias: 60,
        mensagem_confirmacao: null,
        politica_atraso: null,
      });

      expect(resultado.success).toBe(true);
    });

    it('recusa valores fora dos limites com mensagem em pt-BR', () => {
      const casosInvalidos = [
        { granularidade_min: 1 },
        { granularidade_min: 999 },
        { prazo_reserva_min: 1 },
        { prazo_reserva_min: 2000 },
        { tolerancia_atraso_min: 0 },
        { tolerancia_atraso_min: 180 },
        { antecedencia_min_horas: 0 },
        { antecedencia_min_horas: 1000 },
        { antecedencia_max_dias: 0 },
        { antecedencia_max_dias: 500 },
      ];

      for (const caso of casosInvalidos) {
        const resultado = atualizarConfiguracaoSalaoSchema.safeParse(caso);
        expect(resultado.success).toBe(false);
      }
    });

    it('recusa campo numérico nulo com mensagem em pt-BR sem inglês', () => {
      const resultado = atualizarConfiguracaoSalaoSchema.safeParse({
        granularidade_min: null,
      });

      expect(resultado.success).toBe(false);
      if (!resultado.success) {
        const mensagem = resultado.error.issues[0]?.message ?? '';
        expect(mensagem).not.toMatch(/expected number|invalid input|received null/i);
      }
    });
  });
});
