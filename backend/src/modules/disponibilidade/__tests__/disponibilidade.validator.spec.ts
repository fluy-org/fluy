import { BadRequestException } from '@nestjs/common';
import { atualizarDisponibilidadeSemanalSchema } from '@fluy/schema';
import { DisponibilidadeValidator } from '@/modules/disponibilidade/disponibilidade.validator';

describe('DisponibilidadeValidator', () => {
  const validator = new DisponibilidadeValidator();

  it('rejeita janelas semanais sobrepostas no mesmo dia com mensagem clara citando o dia', () => {
    const resultado = atualizarDisponibilidadeSemanalSchema.safeParse({
      janelas: [
        { dia_semana: 2, hora_inicio: '09:00', hora_fim: '12:00' },
        { dia_semana: 2, hora_inicio: '11:00', hora_fim: '14:00' },
      ],
    });

    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      const mensagem = resultado.error.issues[0]?.message ?? '';
      expect(mensagem).toContain('Terça');
      expect(mensagem.toLowerCase()).not.toContain('janela');
      expect(resultado.error.issues[0]?.path).toEqual(['janelas', 1]);
    }
  });

  it('rejeita horário inicial maior ou igual ao final citando o dia e sem usar "janela"', () => {
    const resultado = atualizarDisponibilidadeSemanalSchema.safeParse({
      janelas: [{ dia_semana: 4, hora_inicio: '18:00', hora_fim: '09:00' }],
    });

    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      const mensagem = resultado.error.issues[0]?.message ?? '';
      expect(mensagem).toContain('Quinta');
      expect(mensagem.toLowerCase()).not.toContain('janela');
      expect(resultado.error.issues[0]?.path).toEqual([
        'janelas',
        0,
        'hora_fim',
      ]);
    }
  });

  it('rejeita janelas semanais sobrepostas no mesmo dia', () => {
    expect(() =>
      validator.validarAtualizacaoSemanal({
        janelas: [
          { dia_semana: 1, hora_inicio: '09:00', hora_fim: '12:00' },
          { dia_semana: 1, hora_inicio: '11:00', hora_fim: '14:00' },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('aceita janelas semanais adjacentes', () => {
    const dados = {
      janelas: [
        { dia_semana: 1, hora_inicio: '09:00', hora_fim: '12:00' },
        { dia_semana: 1, hora_inicio: '12:00', hora_fim: '14:00' },
      ],
    };

    expect(validator.validarAtualizacaoSemanal(dados)).toBe(dados);
  });

  it('rejeita override aberto sem janelas', () => {
    expect(() =>
      validator.validarAtualizacaoOverride({ fechado: false }),
    ).toThrow(BadRequestException);
  });

  it('rejeita override fechado com janelas', () => {
    expect(() =>
      validator.validarAtualizacaoOverride({
        fechado: true,
        janelas: [{ hora_inicio: '09:00', hora_fim: '12:00' }],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejeita janelas sobrepostas em override aberto', () => {
    expect(() =>
      validator.validarAtualizacaoOverride({
        fechado: false,
        janelas: [
          { hora_inicio: '09:00', hora_fim: '12:00' },
          { hora_inicio: '11:00', hora_fim: '14:00' },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejeita data de override inválida', () => {
    expect(() => validator.validarData('2026-02-30')).toThrow(
      BadRequestException,
    );
  });
});
