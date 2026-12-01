import {
  Component,
  computed,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import type {
  AcaoAgendamento,
  AvaliacaoHorarioAgendamentoResponseDto,
  CancelarAgendamentoDto,
  ConcluirAgendamentoDto,
  HorariosLivresResponseDto,
  RemarcarAgendamentoDto,
} from '@fluy/schema';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonModal,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ApiError } from '@app/core/errors/api-error';
import {
  extrairMesDaData,
  gerarGradeDoMes,
} from '@app/shared/utils/calendario';
import { extrairDataCivil } from '@app/shared/utils/data-civil';
import { DetalheAgendamentoComponent } from '@app/features/salao/agenda/components/detalhe-agendamento/detalhe-agendamento.component';
import { ConfirmacaoFaltaComponent } from '@app/features/salao/agenda/components/confirmacao-falta/confirmacao-falta.component';
import { FormularioCancelamentoComponent } from '@app/features/salao/agenda/components/formulario-cancelamento/formulario-cancelamento.component';
import { FormularioConclusaoComponent } from '@app/features/salao/agenda/components/formulario-conclusao/formulario-conclusao.component';
import { FormularioRemarcacaoComponent } from '@app/features/salao/agenda/components/formulario-remarcacao/formulario-remarcacao.component';
import { AgendaService } from '@app/features/salao/agenda/services/agenda.service';
import { SecaoLembretesComponent } from '@app/features/salao/lembretes/components/secao-lembretes/secao-lembretes.component';
import { SecaoNotasComponent } from '@app/features/salao/notas/components/secao-notas/secao-notas.component';
import { LembretesService } from '@app/features/salao/lembretes/services/lembretes.service';
import { SecaoAnexosComponent } from '@app/features/salao/anexos/components/secao-anexos/secao-anexos.component';
import { SecaoReferenciasComponent } from '@app/features/salao/anexos/components/secao-referencias/secao-referencias.component';
import {
  ACOES_DO_ATENDIMENTO,
  ACOES_SEM_ATENDIMENTO,
  ESTILO_ACAO_AGENDAMENTO,
  ROTULO_AVISO_ACAO_AGENDAMENTO,
} from '@app/features/salao/agenda/agenda-data';

import type { EstadoPaginaDetalhe } from '@app/features/salao/agenda/contracts';

@Component({
  selector: 'app-agendamento-detalhe',
  templateUrl: './agendamento-detalhe.page.html',
  styleUrls: ['./agendamento-detalhe.page.scss'],
  standalone: true,
  imports: [
    ConfirmacaoFaltaComponent,
    DetalheAgendamentoComponent,
    FormularioCancelamentoComponent,
    FormularioConclusaoComponent,
    FormularioRemarcacaoComponent,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonModal,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
    SecaoLembretesComponent,
    SecaoNotasComponent,
    SecaoAnexosComponent,
    SecaoReferenciasComponent,
  ],
})
export class AgendamentoDetalhePage implements OnInit {
  private readonly agendaService = inject(AgendaService);
  private readonly lembretesService = inject(LembretesService);
  private readonly route = inject(ActivatedRoute);

  readonly agendamento = this.agendaService.agendamento;
  readonly secaoAnexos = viewChild(SecaoAnexosComponent);
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly offline = signal(false);
  // O modal aberto é identificado pela própria ação que o abriu, o mesmo enum
  // que `acionar()` recebe do contrato de `acoes_permitidas`.
  readonly acaoAberta = signal<AcaoAgendamento | null>(null);
  readonly executando = signal(false);
  readonly erroAcao = signal<string | null>(null);
  readonly horariosDaRemarcacao = signal<HorariosLivresResponseDto['horarios']>(
    [],
  );
  readonly carregandoHorarios = signal(false);
  readonly avaliandoRemarcacao = signal(false);
  readonly mesDaRemarcacao = signal(extrairMesDaData(new Date().toISOString()));
  readonly diasDisponiveisRemarcacao = signal<string[]>([]);
  readonly diasBloqueadosRemarcacao = signal<string[]>([]);
  readonly carregandoDiasRemarcacao = signal(false);
  readonly erroDiasRemarcacao = signal<string | null>(null);
  readonly gradeDaRemarcacao = computed(() => {
    const fusoHorario = this.agendamento()?.fuso_horario;
    const dataMinima = fusoHorario
      ? extrairDataCivil({
          instante: new Date().toISOString(),
          fusoHorario,
        })
      : null;

    return gerarGradeDoMes({
      mes: this.mesDaRemarcacao(),
      diasDisponiveis: this.diasDisponiveisRemarcacao(),
      diasBloqueados: this.diasBloqueadosRemarcacao(),
      modoSalao: true,
      dataMinima,
    });
  });
  readonly avaliacaoDaRemarcacao =
    signal<AvaliacaoHorarioAgendamentoResponseDto | null>(null);
  private requisicaoDiasRemarcacaoId = 0;
  private requisicaoHorariosRemarcacaoId = 0;
  private requisicaoAvaliacaoRemarcacaoId = 0;

  readonly estadoPagina = computed<EstadoPaginaDetalhe>(() => {
    if (this.carregando()) {
      return 'carregando';
    }

    if (this.offline()) {
      return 'offline';
    }

    return this.erro() ? 'erro' : 'detalhe';
  });

  readonly temAcoes = computed(
    () => (this.agendamento()?.acoes_permitidas ?? []).length > 0,
  );

  readonly acoesDoAtendimento = computed(() =>
    this.montarAcoes(ACOES_DO_ATENDIMENTO),
  );

  readonly acoesSemAtendimento = computed(() =>
    this.montarAcoes(ACOES_SEM_ATENDIMENTO),
  );

  readonly avisos = computed(() =>
    (this.agendamento()?.avisos ?? []).map(
      (aviso) => ROTULO_AVISO_ACAO_AGENDAMENTO[aviso] ?? aviso,
    ),
  );

  ngOnInit(): void {
    void this.carregar();
  }

  recarregar(): void {
    void this.carregar();
  }

  acionar(acao: AcaoAgendamento): void {
    if (acao === 'remarcar') {
      const fusoHorario = this.agendamento()?.fuso_horario;
      const hoje = fusoHorario
        ? extrairDataCivil({ instante: new Date().toISOString(), fusoHorario })
        : new Date().toISOString().slice(0, 10);
      this.mesDaRemarcacao.set(extrairMesDaData(hoje));
      this.dataDaRemarcacao.set('');
      this.horariosDaRemarcacao.set([]);
      this.avaliacaoDaRemarcacao.set(null);
      void this.carregarDiasDaRemarcacao();
    }

    this.erroAcao.set(null);
    this.acaoAberta.set(acao);
  }

  fecharAcao(): void {
    if (this.executando()) {
      return;
    }

    this.acaoAberta.set(null);
  }

  aoFecharAcao(): void {
    // Sincroniza o signal quando o usuário fecha o modal por gesto ou backdrop.
    // Sem isso, um fechamento durante o envio deixaria o signal preenchido e o
    // botão da ação pararia de reabrir o modal.
    this.erroAcao.set(null);
    this.acaoAberta.set(null);
  }

  // A conclusão pode criar o lembrete de manutenção no backend; as listas de
  // lembretes abertas são recarregadas para mostrá-lo, sem que uma falha nisso
  // pareça falha da conclusão.
  confirmarConclusao(dados: ConcluirAgendamentoDto): Promise<void> {
    return this.executarAcao({
      operacao: async (id) => {
        const agendamento = await this.agendaService.concluir({ id, dados });

        await this.lembretesService.recarregarListas({
          clienteId: agendamento.cliente.id,
          agendamentoId: id,
        });
      },
      mensagemOffline: 'Sem conexão. A conclusão não foi registrada.',
    });
  }

  atualizarObservacao({
    id,
    temObservacoes,
  }: {
    id: string;
    temObservacoes: boolean;
  }): void {
    this.agendaService.atualizarObservacao({ id, temObservacoes });
  }

  atualizarQuantidadeAnexos({
    id,
    quantidade,
  }: {
    id: string;
    quantidade: number;
  }): void {
    this.agendaService.atualizarQuantidadeAnexos({ id, quantidade });
    this.secaoAnexos()?.recarregar();
  }

  confirmarFalta(): Promise<void> {
    return this.executarAcao({
      operacao: (id) => this.agendaService.marcarFalta(id),
      mensagemOffline: 'Sem conexão. O no-show não foi registrado.',
    });
  }

  confirmarCancelamento(dados: CancelarAgendamentoDto): Promise<void> {
    return this.executarAcao({
      operacao: (id) => this.agendaService.cancelar({ id, dados }),
      mensagemOffline: 'Sem conexão. O cancelamento não foi registrado.',
    });
  }

  confirmarRemarcacao(dados: RemarcarAgendamentoDto): Promise<void> {
    return this.executarAcao({
      operacao: (id) => this.agendaService.remarcar({ id, dados }),
      mensagemOffline: 'Sem conexão. A remarcação não foi registrada.',
    });
  }

  async carregarHorariosDaRemarcacao(data: string): Promise<void> {
    const id = this.agendamento()?.id;
    const requisicaoId = ++this.requisicaoHorariosRemarcacaoId;

    this.dataDaRemarcacao.set(data);
    this.horariosDaRemarcacao.set([]);
    this.avaliacaoDaRemarcacao.set(null);

    if (!id || !data) {
      this.carregandoHorarios.set(false);
      return;
    }

    this.carregandoHorarios.set(true);
    this.erroAcao.set(null);

    try {
      const resposta = await this.agendaService.getHorariosLivresParaRemarcacao(
        { id, dados: { data } },
      );

      if (requisicaoId === this.requisicaoHorariosRemarcacaoId) {
        this.horariosDaRemarcacao.set(resposta.horarios);
      }
    } catch (error) {
      if (requisicaoId === this.requisicaoHorariosRemarcacaoId) {
        this.tratarErroDaAcao({
          error,
          mensagemOffline: 'Sem conexão. Os horários não foram carregados.',
        });
      }
    } finally {
      if (requisicaoId === this.requisicaoHorariosRemarcacaoId) {
        this.carregandoHorarios.set(false);
      }
    }
  }

  mudarMesDaRemarcacao(mes: string): void {
    this.mesDaRemarcacao.set(mes);
    void this.carregarDiasDaRemarcacao();
  }

  async carregarDiasDaRemarcacao(): Promise<void> {
    const procedimentoId = this.agendamento()?.procedimento.id;
    const mes = this.mesDaRemarcacao();
    const requisicaoId = ++this.requisicaoDiasRemarcacaoId;

    if (!procedimentoId) {
      this.carregandoDiasRemarcacao.set(false);
      return;
    }

    this.carregandoDiasRemarcacao.set(true);
    this.erroDiasRemarcacao.set(null);

    try {
      const resposta = await this.agendaService.getDiasDisponiveis({
        procedimento_id: procedimentoId,
        mes,
      });

      if (requisicaoId === this.requisicaoDiasRemarcacaoId) {
        this.diasDisponiveisRemarcacao.set(resposta.dias);
        this.diasBloqueadosRemarcacao.set(resposta.dias_bloqueados ?? []);
      }
    } catch (error) {
      if (requisicaoId === this.requisicaoDiasRemarcacaoId) {
        if (!(error instanceof ApiError)) {
          throw error;
        }

        this.erroDiasRemarcacao.set(error.message);
      }
    } finally {
      if (requisicaoId === this.requisicaoDiasRemarcacaoId) {
        this.carregandoDiasRemarcacao.set(false);
      }
    }
  }

  async avaliarHorarioDaRemarcacao(horaInicio: string): Promise<void> {
    const id = this.agendamento()?.id;
    const data = this.dataDaRemarcacao();
    const requisicaoId = ++this.requisicaoAvaliacaoRemarcacaoId;

    this.avaliacaoDaRemarcacao.set(null);

    if (!id || !data || !horaInicio) {
      this.avaliandoRemarcacao.set(false);
      return;
    }

    this.erroAcao.set(null);
    this.avaliandoRemarcacao.set(true);

    try {
      const avaliacao = await this.agendaService.avaliarHorarioParaRemarcacao({
        id,
        dados: {
          data,
          hora_inicio: horaInicio,
        },
      });
      if (requisicaoId === this.requisicaoAvaliacaoRemarcacaoId) {
        this.avaliacaoDaRemarcacao.set(avaliacao);
      }
    } catch (error) {
      if (requisicaoId === this.requisicaoAvaliacaoRemarcacaoId) {
        this.tratarErroDaAcao({
          error,
          mensagemOffline: 'Sem conexão. O horário não foi avaliado.',
        });
      }
    } finally {
      if (requisicaoId === this.requisicaoAvaliacaoRemarcacaoId) {
        this.avaliandoRemarcacao.set(false);
      }
    }
  }

  private readonly dataDaRemarcacao = signal('');

  private async executarAcao({
    operacao,
    mensagemOffline,
  }: {
    operacao: (id: string) => Promise<unknown>;
    mensagemOffline: string;
  }): Promise<void> {
    const id = this.agendamento()?.id;

    if (!id) {
      return;
    }

    this.executando.set(true);
    this.erroAcao.set(null);

    try {
      await operacao(id);
      this.acaoAberta.set(null);
    } catch (error) {
      this.tratarErroDaAcao({ error, mensagemOffline });
    } finally {
      this.executando.set(false);
    }
  }

  private tratarErroDaAcao({
    error,
    mensagemOffline,
  }: {
    error: unknown;
    mensagemOffline: string;
  }): void {
    if (!(error instanceof ApiError)) {
      throw error;
    }

    // Status 0 é falha de rede: o painel bloqueia a operação em vez de
    // bufferizar, então a mensagem diz que nada foi gravado.
    this.erroAcao.set(error.status === 0 ? mensagemOffline : error.message);
  }

  private montarAcoes(ordemDeExibicao: AcaoAgendamento[]) {
    const permitidas = this.agendamento()?.acoes_permitidas ?? [];

    return ordemDeExibicao
      .filter((acao) => permitidas.includes(acao))
      .map((acao) => ({ acao, ...ESTILO_ACAO_AGENDAMENTO[acao] }));
  }

  async carregar(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      return;
    }

    this.carregando.set(true);
    this.erro.set(null);
    this.offline.set(false);

    try {
      await this.agendaService.getEntidade(id);
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      // Status 0 é falha de rede: o painel bloqueia a operação em vez de
      // bufferizar, então a tela pede nova tentativa.
      if (error.status === 0) {
        this.offline.set(true);
      } else {
        this.erro.set(error.message);
      }
    } finally {
      this.carregando.set(false);
    }
  }
}
