import type { EnvioProximoAtendimentoReservado } from '@/modules/proximo-atendimento/contracts';
import {
  descreverTempoRestante,
  montarConteudoProximoAtendimento,
} from '@/modules/proximo-atendimento/proximo-atendimento-utils';

const MINUTO = 60_000;

describe('descreverTempoRestante', () => {
  it.each([
    [1, '1 minuto'],
    [500, '1 minuto'],
    [MINUTO, '1 minuto'],
    [MINUTO + 1, '2 minutos'],
    [12 * MINUTO, '12 minutos'],
    [30 * MINUTO - 50, '30 minutos'],
    [60 * MINUTO, '1 hora'],
    [61 * MINUTO, '1 hora e 1 minuto'],
    [90 * MINUTO, '1 hora e 30 minutos'],
    [120 * MINUTO - 50, '2 horas'],
  ])('descreve %d ms como "%s"', (restante, esperado) => {
    expect(descreverTempoRestante(restante)).toBe(esperado);
  });
});

describe('montarConteudoProximoAtendimento', () => {
  const envio: EnvioProximoAtendimentoReservado = {
    salaoId: 'salao-1',
    usuarioSalaoId: 'usuario-salao-1',
    agendamentoId: 'agendamento-1',
    inicioEm: new Date('2030-01-10T17:00:00Z'),
    fusoHorario: 'America/Sao_Paulo',
    cliente: { nome: 'Ana' },
    procedimento: { nome: 'Corte' },
  };

  it('diz serviço, cliente, horário e quanto falta', () => {
    expect(
      montarConteudoProximoAtendimento({
        envio,
        agora: new Date('2030-01-10T16:48:00Z'),
      }),
    ).toEqual({
      titulo: 'Próximo atendimento',
      mensagem: 'Corte com Ana às 14:00, em 12 minutos',
      rota: '/painel/agenda/agendamento-1',
      marcador: 'proximo-atendimento-agendamento-1',
      validadeSegundos: 720,
    });
  });

  it('usa o fuso do salão', () => {
    const { mensagem } = montarConteudoProximoAtendimento({
      envio: { ...envio, fusoHorario: 'America/Manaus' },
      agora: new Date('2030-01-10T16:00:00Z'),
    });

    expect(mensagem).toBe('Corte com Ana às 13:00, em 1 hora');
  });

  it('avisa que é amanhã quando vira o dia no fuso do salão', () => {
    const { mensagem } = montarConteudoProximoAtendimento({
      envio: { ...envio, inicioEm: new Date('2030-01-11T03:30:00Z') },
      agora: new Date('2030-01-11T02:30:00Z'),
    });

    expect(mensagem).toBe('Corte com Ana amanhã às 00:30, em 1 hora');
  });

  it('não diz amanhã quando só o dia UTC virou', () => {
    const { mensagem } = montarConteudoProximoAtendimento({
      envio: { ...envio, inicioEm: new Date('2030-01-11T00:15:00Z') },
      agora: new Date('2030-01-10T23:45:00Z'),
    });

    expect(mensagem).toBe('Corte com Ana às 21:15, em 30 minutos');
  });

  it('mantém validade de ao menos um segundo', () => {
    const { validadeSegundos } = montarConteudoProximoAtendimento({
      envio,
      agora: new Date(envio.inicioEm.getTime() - 1),
    });

    expect(validadeSegundos).toBe(1);
  });
});
