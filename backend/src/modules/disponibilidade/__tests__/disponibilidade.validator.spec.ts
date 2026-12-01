import { BadRequestException } from '@nestjs/common';
import {
  atualizarDisponibilidadeSemanalSchema,
  atualizarOverrideDisponibilidadeSchema,
  dataDisponibilidadeSchema,
} from '@fluy/schema';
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

  it('rejeita data de dia especial inválida sem citar YYYY-MM-DD', () => {
    const resultado = dataDisponibilidadeSchema.safeParse('2026-02-30');
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toBe('Escolha uma data válida.');
    }

    expect(() => validator.validarData('2026-02-30')).toThrow(
      'Escolha uma data válida.',
    );
  });

  it('usa "dia especial" e não "override" nas mensagens de validação', () => {
    const semJanelas = atualizarOverrideDisponibilidadeSchema.safeParse({
      fechado: false,
    });
    expect(semJanelas.success).toBe(false);
    if (!semJanelas.success) {
      const msg = semJanelas.error.issues[0]?.message ?? '';
      expect(msg.toLowerCase()).toContain('dia especial');
      expect(msg.toLowerCase()).not.toContain('override');
    }

    const fechadoComJanelas = atualizarOverrideDisponibilidadeSchema.safeParse({
      fechado: true,
      janelas: [{ hora_inicio: '09:00', hora_fim: '12:00' }],
    });
    expect(fechadoComJanelas.success).toBe(false);
    if (!fechadoComJanelas.success) {
      const msg = fechadoComJanelas.error.issues[0]?.message ?? '';
      expect(msg.toLowerCase()).toContain('dia especial');
      expect(msg.toLowerCase()).not.toContain('override');
    }
  });
});
