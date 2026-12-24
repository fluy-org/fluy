import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AvaliarHorarioAgendamentoQueryDto,
  CriarAgendamentoDto,
  ListarAgendaDiaQueryDto,
  ListarHorariosLivresQueryDto,
  ListarResumoAgendaQueryDto,
} from '@fluy/schema';
import {
  dataHoraCivilParaUtc,
  utcParaDataHoraCivil,
} from '@/shared/horario-salao/horario-salao.utils';
import type {
  AgendaDoDiaResultado,
  AgendamentoDaAgendaPersistido,
  AgendamentoDaAgendaResultado,
  AgendamentoDetalheResultado,
  AvaliarHorarioAgendamentoInput,
  DadosParaAvaliacaoHorario,
  RemarcacaoEmConsulta,
  ResumoDaAgendaResultado,
} from '@/modules/agendamento/contracts';
import {
  calcularAcoesDoAgendamento,
  calcularValorPago,
  calcularValorPendente,
  calcularValorSinalDoProcedimento,
  contarAgendamentosPorDia,
} from '@/modules/agendamento/agendamento-utils';
import { AgendamentoDisponibilidadeService } from '@/modules/agendamento/agendamento-disponibilidade.service';
import { AgendamentoRepository } from '@/modules/agendamento/agendamento.repository';
import { AgendamentoValidator } from '@/modules/agendamento/agendamento.validator';
import { DisponibilidadeService } from '@/modules/disponibilidade/disponibilidade.service';
import { ProcedimentoService } from '@/modules/procedimento/procedimento.service';
import { SalaoConfiguracaoService } from '@/modules/salao-configuracao/salao-configuracao.service';
import { SalaoConsultaService } from '@/modules/salao/salao-consulta.service';
import { ClienteService } from '@/modules/cliente/cliente.service';
import { AgendamentoAvisoService } from '@/modules/aviso/agendamento-aviso.service';
import { RecebimentoPixService } from '@/modules/salao-configuracao/recebimento-pix.service';
import {
  avaliarPagamentoOnlineDisponivel,
  avaliarRegraPagamento,
} from '@/modules/salao-configuracao/pagamento-regra.utils';

@Injectable()
export class AgendamentoService {
  constructor(
    private readonly agendamentoRepository: AgendamentoRepository,
    private readonly agendamentoDisponibilidadeService: AgendamentoDisponibilidadeService,
    private readonly agendamentoValidator: AgendamentoValidator,
    private readonly disponibilidadeService: DisponibilidadeService,
    private readonly procedimentoService: ProcedimentoService,
    private readonly salaoConfiguracaoService: SalaoConfiguracaoService,
    private readonly salaoConsultaService: SalaoConsultaService,
    private readonly clienteService: ClienteService,
    private readonly agendamentoAvisoService: AgendamentoAvisoService,
    private readonly recebimentoPixService: RecebimentoPixService,
  ) {}

  async listarHorariosLivres({
    salaoId,
    dados,
    apenasDisponiveis = false,
    bloquearInicioPassado = false,
  }: {
    salaoId: string;
    dados: ListarHorariosLivresQueryDto;
    apenasDisponiveis?: boolean;
    bloquearInicioPassado?: boolean;
  }) {
    const dadosParaAvaliacao = await this.buscarDadosParaAvaliacaoHorario({
      salaoId,
      procedimentoId: dados.procedimento_id,
      data: dados.data,
    });
    const dadosParaAvaliarDisponibilidade = {
      ...this.montarDadosParaAvaliarDisponibilidade({
        dadosParaAvaliacao,
        data: dados.data,
        horaInicio: '00:00',
        duracaoMin: dadosParaAvaliacao.procedimento.duracao_min,
      }),
      apenasDisponiveis,
      // Horário de hoje que já passou só entra como encaixe, com confirmação.
      bloquearInicioPassado:
        bloquearInicioPassado ||
        dados.data === this.resolverHoje(dadosParaAvaliacao.fusoHorario),
    };

    return {
      data: dados.data,
      horarios: this.agendamentoDisponibilidadeService
        .listarHorariosLivres(dadosParaAvaliarDisponibilidade)
        .map((hora_inicio) => ({ hora_inicio })),
    };
  }

  async listarDiasDisponiveis({
    salaoId,
    dados,
    respeitarAntecedencia = true,
    remarcacao,
  }: {
    salaoId: string;
    dados: { procedimento_id: string; mes: string };
    respeitarAntecedencia?: boolean;
    remarcacao?: RemarcacaoEmConsulta;
  }): Promise<{ mes: string; dias: string[]; dias_bloqueados: string[] }> {
    const [fusoHorario, configuracao, procedimento] = await Promise.all([
      this.salaoConsultaService.obterFusoHorario(salaoId),
      this.salaoConfiguracaoService.buscar(salaoId),
      this.procedimentoService.buscarParaAgendamentoManual({
        id: dados.procedimento_id,
        salaoId,
      }),
    ]);

    const agora = new Date();
    const hojeStr = utcParaDataHoraCivil({
      dataHora: agora,
      fusoHorario,
    }).data;
    const [ano, numeroDoMes] = dados.mes.split('-').map(Number);
    const totalDias = new Date(Date.UTC(ano, numeroDoMes, 0)).getUTCDate();

    const dataMaximaObj = new Date(agora);
    dataMaximaObj.setUTCDate(
      dataMaximaObj.getUTCDate() + configuracao.antecedencia_max_dias,
    );
    const dataMaximaStr = utcParaDataHoraCivil({
      dataHora: dataMaximaObj,
      fusoHorario,
    }).data;

    const datasDoMes = Array.from(
      { length: totalDias },
      (_, index) => `${dados.mes}-${String(index + 1).padStart(2, '0')}`,
    );

    const avaliacoes: {
      dataStr: string;
      disponivel: boolean;
      bloqueado: boolean;
    }[] = [];
    const tamanhoLote = 5;

    for (let i = 0; i < datasDoMes.length; i += tamanhoLote) {
      const lote = datasDoMes.slice(i, i + tamanhoLote);
      const resultadosLote = await Promise.all(
        lote.map(async (dataStr) => {
          const foraDoIntervalo =
            dataStr < hojeStr ||
            (respeitarAntecedencia && dataStr > dataMaximaStr);

          // Para o salão (respeitarAntecedencia = false), ainda precisamos saber
          // quais dias do mês inteiro estão fechados por override "sem atendimento".
          if (foraDoIntervalo && respeitarAntecedencia) {
            return { dataStr, disponivel: false, bloqueado: false };
          }

          const profissionaisDoDia =
            await this.disponibilidadeService.listarProfissionaisComJanelasNoDia(
              {
                salaoId,
                data: dataStr,
              },
            );
          const profissionais = remarcacao
            ? profissionaisDoDia.filter(
                ({ id }) => id === remarcacao.profissionalId,
              )
            : profissionaisDoDia;
          const bloqueado =
            profissionais.length > 0 &&
            profissionais.every((profissional) => profissional.fechado);

          if (bloqueado || foraDoIntervalo) {
            return { dataStr, disponivel: false, bloqueado };
          }

          const ocupacoes =
            await this.agendamentoRepository.listarOcupacoesDoDia({
              salaoId,
              data: dataStr,
              fusoHorario,
              ignorarAgendamentoId: remarcacao?.agendamentoId,
            });
          const horarios =
            this.agendamentoDisponibilidadeService.listarHorariosLivres({
              ...this.montarDadosParaAvaliarDisponibilidade({
                dadosParaAvaliacao: {
                  configuracao,
                  fusoHorario,
                  ocupacoes,
                  procedimento,
                  profissionais,
                },
                data: dataStr,
                horaInicio: '00:00',
                duracaoMin: remarcacao?.duracaoMin ?? procedimento.duracao_min,
              }),
              // As antecedências limitam a cliente; para o salão são só aviso.
              apenasDisponiveis: respeitarAntecedencia,
              bloquearInicioPassado: true,
            });

          return {
            dataStr,
            disponivel: horarios.length > 0,
            bloqueado: false,
          };
        }),
      );
      avaliacoes.push(...resultadosLote);
    }

    const dias: string[] = [];
    const dias_bloqueados: string[] = [];
    for (const item of avaliacoes) {
      if (item.bloqueado) {
        dias_bloqueados.push(item.dataStr);
      } else if (item.disponivel) {
        dias.push(item.dataStr);
      }
    }

    return { mes: dados.mes, dias, dias_bloqueados };
  }

  async listarAgendaDoDia({
    salaoId,
    dados,
  }: {
    salaoId: string;
    dados: ListarAgendaDiaQueryDto;
  }): Promise<AgendaDoDiaResultado> {
    const fusoHorario =
      await this.salaoConsultaService.obterFusoHorario(salaoId);
    const data = dados.data ?? this.resolverHoje(fusoHorario);
    const agendamentos = await this.agendamentoRepository.listarDoDia({
      salaoId,
      data,
      fusoHorario,
    });

    return {
      data,
      fusoHorario,
      agendamentos: agendamentos.map((agendamento) =>
        this.acrescentarValores(agendamento),
      ),
    };
  }

  async listarResumoDoPeriodo({
    salaoId,
    dados,
  }: {
    salaoId: string;
    dados: ListarResumoAgendaQueryDto;
  }): Promise<ResumoDaAgendaResultado> {
    const fusoHorario =
      await this.salaoConsultaService.obterFusoHorario(salaoId);
    const instantes = await this.agendamentoRepository.listarInstantesDoPeriodo(
      {
        salaoId,
        dataInicio: dados.data_inicio,
        dataFim: dados.data_fim,
        fusoHorario,
      },
    );

    return { dias: contarAgendamentosPorDia({ instantes, fusoHorario }) };
  }

  async buscarDetalhe({
    id,
    salaoId,
  }: {
    id: string;
    salaoId: string;
  }): Promise<AgendamentoDetalheResultado> {
    const [fusoHorario, configuracao, agendamento] = await Promise.all([
      this.salaoConsultaService.obterFusoHorario(salaoId),
      this.salaoConfiguracaoService.buscar(salaoId),
      this.agendamentoRepository.buscarDetalhe({ id, salaoId }),
    ]);

    if (!agendamento) {
      throw new NotFoundException('Agendamento não encontrado.');
    }

    return {
      ...this.acrescentarValores(agendamento),
      remarcado_vezes: agendamento.remarcado_vezes,
      fusoHorario,
      status_pagamento: agendamento.status_pagamento,
      situacao_pagamento: agendamento.situacao_pagamento,
      motivo_cancelamento: agendamento.motivo_cancelamento,
      desfecho: agendamento.desfecho ?? null,
      ...calcularAcoesDoAgendamento({
        estado: agendamento.estado,
        inicioEm: agendamento.inicio_em,
        toleranciaAtrasoMin: configuracao.tolerancia_atraso_min,
        agora: new Date(),
      }),
    };
  }

  async avaliarHorario({
    salaoId,
    dados,
  }: {
    salaoId: string;
    dados: AvaliarHorarioAgendamentoQueryDto;
  }) {
    const dadosParaAvaliacao = await this.buscarDadosParaAvaliacaoHorario({
      salaoId,
      procedimentoId: dados.procedimento_id,
      data: dados.data,
    });

    return this.agendamentoDisponibilidadeService.avaliarHorario(
      this.montarDadosParaAvaliarDisponibilidade({
        dadosParaAvaliacao,
        data: dados.data,
        horaInicio: dados.hora_inicio,
        duracaoMin: dadosParaAvaliacao.procedimento.duracao_min,
      }),
    );
  }

  async criar({
    salaoId,
    dados,
    bloquearProcedimentoDuplicadoNoDia = false,
    notificarCliente = false,
    reservar = false,
    exigirSemSinal = false,
    publico = false,
    sessaoClienteId,
    pagamentoNoSalao = false,
  }: {
    salaoId: string;
    dados: CriarAgendamentoDto;
    bloquearProcedimentoDuplicadoNoDia?: boolean;
    notificarCliente?: boolean;
    reservar?: boolean;
    exigirSemSinal?: boolean;
    publico?: boolean;
    sessaoClienteId?: string;
    pagamentoNoSalao?: boolean;
  }) {
    await this.clienteService.buscarPorId({
      id: dados.cliente_id,
      salaoId,
    });
    const dadosParaAvaliacao = await this.buscarDadosParaAvaliacaoHorario({
      salaoId,
      procedimentoId: dados.procedimento_id,
      data: dados.data,
    });

    // Só o salão pode encaixar um procedimento desativado. A cliente pode ter
    // a página aberta desde antes da desativação.
    if (publico && !dadosParaAvaliacao.procedimento.ativo) {
      throw new ConflictException(
        'Este procedimento não está mais disponível. Escolha outro.',
      );
    }

    const escopoDuplicidade = {
      salaoId,
      clienteId: dados.cliente_id,
      procedimentoId: dados.procedimento_id,
      data: dados.data,
      fusoHorario: dadosParaAvaliacao.fusoHorario,
    };

    if (bloquearProcedimentoDuplicadoNoDia) {
      const agendamentoExistente =
        await this.agendamentoRepository.buscarAgendamentoDoProcedimentoNoDia(
          escopoDuplicidade,
        );

      if (agendamentoExistente) {
        if (agendamentoExistente.estado === 'reservado') {
          throw new ConflictException(
            publico
              ? 'Você já tem uma reserva aguardando pagamento neste dia.'
              : 'A cliente já tem uma reserva aguardando pagamento neste dia.',
          );
        }

        throw new ConflictException(
          publico
            ? 'Você já possui este procedimento agendado neste dia.'
            : 'A cliente já possui este procedimento agendado neste dia.',
        );
      }
    }

    const avaliacao = this.agendamentoDisponibilidadeService.avaliarHorario(
      this.montarDadosParaAvaliarDisponibilidade({
        dadosParaAvaliacao,
        data: dados.data,
        horaInicio: dados.hora_inicio,
        duracaoMin: dadosParaAvaliacao.procedimento.duracao_min,
      }),
    );
    this.agendamentoValidator.validarCriacao({
      avaliacao,
      confirmarExcecoes: dados.confirmar_excecoes,
      publico,
    });
    const procedimento = dadosParaAvaliacao.procedimento;
    const precoNumerico = Number(procedimento.preco);
    const valorSinalCalculado = calcularValorSinalDoProcedimento(procedimento);
    const valorSinalNumerico = Number(valorSinalCalculado);
    let agendamentoNoSalao = pagamentoNoSalao;

    if (exigirSemSinal || reservar) {
      const configuracaoPagamento =
        await this.recebimentoPixService.buscarPagamentos(salaoId);
      const pagamentoOnlineDisponivel = avaliarPagamentoOnlineDisponivel({
        configuracao: configuracaoPagamento.configuracao,
        provedorAtivo: configuracaoPagamento.provedorPagamentoAtivo,
      });
      const regra = avaliarRegraPagamento({
        preco: precoNumerico,
        valorSinal: valorSinalNumerico,
        pagamentoOnlineDisponivel,
        modalidadeCobrancaOnline:
          configuracaoPagamento.configuracao.modalidade_cobranca_online,
        pagamentoOnlineObrigatorio:
          configuracaoPagamento.configuracao.pagamento_online_obrigatorio,
      });

      if (reservar) {
        if (!regra.permiteOnline) {
          throw new ConflictException(
            'Este procedimento não aceita reserva com pagamento online.',
          );
        }
        agendamentoNoSalao = false;
      } else if (precoNumerico <= 0) {
        agendamentoNoSalao = false;
      } else if (!regra.permiteOnline) {
        agendamentoNoSalao = true;
      } else if (!regra.exigeOnline && pagamentoNoSalao) {
        agendamentoNoSalao = true;
      } else {
        throw new ConflictException(
          'Este procedimento exige reserva e pagamento online.',
        );
      }
    } else if (publico && precoNumerico <= 0) {
      agendamentoNoSalao = false;
    }
    const inicioEm = dataHoraCivilParaUtc({
      data: dados.data,
      hora: dados.hora_inicio,
      fusoHorario: dadosParaAvaliacao.fusoHorario,
    });
    const expiraEm = reservar
      ? new Date(
          Date.now() +
            (await this.salaoConfiguracaoService.buscar(salaoId))
              .prazo_reserva_min *
              60_000,
        )
      : undefined;
    const agendamento = await this.agendamentoRepository.criar({
      dataAgendamento: dados.data,
      salaoId,
      clienteId: dados.cliente_id,
      procedimentoId: dados.procedimento_id,
      profissionalId: avaliacao.profissionalId!,
      sessaoClienteId,
      inicioEm,
      duracaoMin: procedimento.duracao_min,
      precoTotal: procedimento.preco,
      valorSinal: valorSinalCalculado,
      fusoHorario: dadosParaAvaliacao.fusoHorario,
      bloquearProcedimentoDuplicadoNoDia,
      pagamentoNoSalao: agendamentoNoSalao,
      ...(reservar ? { estado: 'reservado' as const, expiraEm } : {}),
    });

    if (!agendamento) {
      if (bloquearProcedimentoDuplicadoNoDia) {
        const duplicado =
          await this.agendamentoRepository.buscarAgendamentoDoProcedimentoNoDia(
            escopoDuplicidade,
          );
        if (duplicado) {
          if (duplicado.estado === 'reservado') {
            throw new ConflictException(
              publico
                ? 'Você já tem uma reserva aguardando pagamento neste dia.'
                : 'A cliente já tem uma reserva aguardando pagamento neste dia.',
            );
          }
          throw new ConflictException(
            publico
              ? 'Você já possui este procedimento agendado neste dia.'
              : 'A cliente já possui este procedimento agendado neste dia.',
          );
        }
      }

      throw new ConflictException('O horário deixou de estar disponível.');
    }

    if (notificarCliente) {
      await this.agendamentoAvisoService.notificarCriacaoManual(
        await this.buscarDetalhe({ id: agendamento.id, salaoId }),
      );
    }

    return agendamento;
  }

  montarDadosParaAvaliarDisponibilidade({
    dadosParaAvaliacao,
    data,
    horaInicio,
    duracaoMin,
  }: {
    dadosParaAvaliacao: DadosParaAvaliacaoHorario;
    data: string;
    horaInicio: string;
    duracaoMin: number;
  }): AvaliarHorarioAgendamentoInput {
    return {
      data,
      horaInicio,
      duracaoMin,
      fusoHorario: dadosParaAvaliacao.fusoHorario,
      granularidadeMin: dadosParaAvaliacao.configuracao.granularidade_min,
      antecedenciaMinHoras:
        dadosParaAvaliacao.configuracao.antecedencia_min_horas,
      antecedenciaMaxDias:
        dadosParaAvaliacao.configuracao.antecedencia_max_dias,
      agora: new Date(),
      profissionais: dadosParaAvaliacao.profissionais,
      ocupacoes: dadosParaAvaliacao.ocupacoes,
    };
  }

  async buscarDadosParaAvaliacaoHorario({
    salaoId,
    procedimentoId,
    data,
    ignorarAgendamentoId,
  }: {
    salaoId: string;
    procedimentoId: string;
    data: string;
    ignorarAgendamentoId?: string;
  }): Promise<DadosParaAvaliacaoHorario> {
    const [fusoHorario, configuracao, procedimento, profissionais] =
      await Promise.all([
        this.salaoConsultaService.obterFusoHorario(salaoId),
        this.salaoConfiguracaoService.buscar(salaoId),
        this.procedimentoService.buscarParaAgendamentoManual({
          id: procedimentoId,
          salaoId,
        }),
        this.disponibilidadeService.listarProfissionaisComJanelasNoDia({
          salaoId,
          data,
        }),
      ]);
    const ocupacoes = await this.agendamentoRepository.listarOcupacoesDoDia({
      salaoId,
      data,
      fusoHorario,
      ignorarAgendamentoId,
    });

    return {
      configuracao,
      fusoHorario,
      ocupacoes,
      procedimento,
      profissionais,
    };
  }

  private resolverHoje(fusoHorario: string): string {
    return utcParaDataHoraCivil({ dataHora: new Date(), fusoHorario }).data;
  }

  private acrescentarValores(
    agendamento: AgendamentoDaAgendaPersistido,
  ): AgendamentoDaAgendaResultado {
    const valorPago = calcularValorPago({
      pagamentos: agendamento.pagamentos,
    });

    return {
      ...agendamento,
      valorPago,
      valorPendente:
        agendamento.estado === 'cancelado' || agendamento.estado === 'falta'
          ? '0.00'
          : calcularValorPendente({
              precoTotal: agendamento.preco_total,
              valorPago,
            }),
    };
  }
}
