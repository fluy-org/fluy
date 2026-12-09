import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { emCentavos } from '@/modules/agendamento/agendamento-utils';
import type {
  ValidarCancelamentoAgendamentoInput,
  ValidarConclusaoAgendamentoInput,
  ValidarCriacaoAgendamentoInput,
  ValidarFaltaAgendamentoInput,
  ValidarRemarcacaoAgendamentoInput,
} from '@/modules/agendamento/contracts';

@Injectable()
export class AgendamentoValidator {
  validarCriacao({
    avaliacao,
    confirmarExcecoes,
    publico = false,
  }: ValidarCriacaoAgendamentoInput): void {
    if (publico) {
      if (avaliacao.status === 'indisponivel') {
        if (avaliacao.bloqueios.includes('sem_profissional_disponivel')) {
          throw new ConflictException(
            'Nenhuma profissional está disponível neste horário.',
          );
        }

        throw new BadRequestException(
          'O horário informado não pode ser agendado.',
        );
      }

      if (avaliacao.status === 'requer_confirmacao') {
        if (avaliacao.avisos.includes('antes_antecedencia_minima')) {
          throw new BadRequestException(
            'O horário selecionado não atende à antecedência mínima para agendamento.',
          );
        }
        if (avaliacao.avisos.includes('apos_antecedencia_maxima')) {
          throw new BadRequestException(
            'O horário selecionado ultrapassa o limite máximo de antecedência para agendamento.',
          );
        }
        throw new BadRequestException(
          'O horário informado não está disponível para agendamento.',
        );
      }

      return;
    }

    if (avaliacao.status === 'indisponivel') {
      if (avaliacao.bloqueios.includes('sem_profissional_disponivel')) {
        throw new ConflictException(
          'Nenhuma profissional está disponível neste horário.',
        );
      }

      throw new BadRequestException(
        'O horário informado não pode ser agendado.',
      );
    }

    if (avaliacao.status === 'requer_confirmacao' && !confirmarExcecoes) {
      throw new BadRequestException(
        'Confirme o encaixe fora do horário de atendimento.',
      );
    }
  }

  validarConclusao({
    estado,
    valorPendente,
    metodoPagamento,
  }: ValidarConclusaoAgendamentoInput): void {
    if (estado === 'reservado') {
      throw new BadRequestException(
        'Só agendamentos com status Agendado podem ser concluídos.',
      );
    }

    if (estado !== 'agendado') {
      throw new ConflictException('Este agendamento já foi encerrado.');
    }

    if (
      metodoPagamento !== null &&
      emCentavos({ valor: valorPendente }) === 0n
    ) {
      throw new BadRequestException('Não há valor pendente para registrar.');
    }
  }

  validarFalta({
    estado,
    inicioEm,
    agora,
  }: ValidarFaltaAgendamentoInput): void {
    if (estado === 'reservado') {
      throw new BadRequestException(
        'Só agendamentos com status Agendado podem receber falta.',
      );
    }

    if (estado !== 'agendado') {
      throw new ConflictException('Este agendamento já foi encerrado.');
    }

    // Antes do horário marcado não existe atraso: marcar falta ali é erro de
    // operação, não no-show. Depois disso a marcação é livre, e a tolerância
    // apenas gradua o aviso que o detalhe já devolve.
    if (agora.getTime() < inicioEm.getTime()) {
      throw new BadRequestException('O atendimento ainda não começou.');
    }
  }

  validarCancelamento({ estado }: ValidarCancelamentoAgendamentoInput): void {
    if (estado !== 'agendado' && estado !== 'reservado') {
      throw new ConflictException('Este agendamento já foi encerrado.');
    }
  }

  validarRemarcacao({
    estado,
    inicioEmAtual,
    inicioEmNovo,
    avaliacao,
    confirmarExcecoes,
  }: ValidarRemarcacaoAgendamentoInput): void {
    if (estado === 'reservado') {
      throw new BadRequestException(
        'Só agendamentos com status Agendado podem ser remarcados.',
      );
    }

    if (estado !== 'agendado') {
      throw new ConflictException('Este agendamento já foi encerrado.');
    }

    if (inicioEmNovo.getTime() === inicioEmAtual.getTime()) {
      throw new BadRequestException('O agendamento já está nesse horário.');
    }

    if (avaliacao.bloqueios.includes('inicio_passado')) {
      throw new BadRequestException(
        'Não é possível remarcar para um horário que já passou.',
      );
    }

    if (avaliacao.status === 'indisponivel') {
      if (avaliacao.bloqueios.includes('sem_profissional_disponivel')) {
        throw new ConflictException(
          'Nenhuma profissional está disponível neste horário.',
        );
      }

      throw new BadRequestException(
        'O horário informado não pode ser agendado.',
      );
    }

    if (avaliacao.status === 'requer_confirmacao' && !confirmarExcecoes) {
      throw new BadRequestException(
        'Confirme o encaixe fora do horário de atendimento antes de remarcar.',
      );
    }
  }
}
