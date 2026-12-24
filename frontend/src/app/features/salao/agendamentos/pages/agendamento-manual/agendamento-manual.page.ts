import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
  ElementRef,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type {
  AvaliacaoHorarioAgendamentoResponseDto,
  ClienteListaItemResponseDto,
  ClienteResponseDto,
  CriarAgendamentoDto,
  CriarClienteDto,
  FusoHorarioBrasil,
  HorariosLivresResponseDto,
} from '@fluy/schema';
import {
  criarAgendamentoSchema,
  formatarWhatsappInternacional,
} from '@fluy/schema';
import {
  AlertController,
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonContent,
  IonHeader,
  IonModal,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { ApiError } from '@app/core/errors/api-error';
import { EscolhaHorarioComponent } from '@app/shared/components/escolha-horario/escolha-horario.component';
import { RotuloAvaliacaoPipe } from '@app/shared/pipes/rotulo-avaliacao.pipe';
import { ToastService } from '@app/shared/services/toast.service';
import {
  extrairMesDaData,
  gerarGradeDoMes,
} from '@app/shared/utils/calendario';
import {
  extrairDataCivil,
  formatarDataHoraCurta,
} from '@app/shared/utils/data-civil';
import { AgendaService } from '@app/features/salao/agenda/services/agenda.service';
import { AgendamentosService } from '@app/features/salao/agendamentos/services/agendamentos.service';
import { FILTROS_PADRAO_LISTA_CLIENTES } from '@app/features/salao/clientes/clientes-data';
import { FormularioClienteComponent } from '@app/features/salao/clientes/components/formulario-cliente/formulario-cliente.component';
import { ClientesService } from '@app/features/salao/clientes/services/clientes.service';
import { ProcedimentosService } from '@app/features/salao/procedimentos/services/procedimentos.service';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { formatarDuracao } from '@app/shared/utils/formatacao';
import { zodValidator } from '@app/shared/utils/zod-validator';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';

@Component({
  selector: 'app-agendamento-manual',
  templateUrl: './agendamento-manual.page.html',
  styleUrls: ['./agendamento-manual.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    EscolhaHorarioComponent,
    FormularioClienteComponent,
    HeaderComponent,
    IonBadge,
    IonButton,
    IonCard,
    IonCardContent,
    IonContent,
    IonHeader,
    IonModal,
    IonSearchbar,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    ReactiveFormsModule,
    RotuloAvaliacaoPipe,
  ],
})
export class AgendamentoManualPage implements OnInit {
  private readonly agendamentosService = inject(AgendamentosService);
  private readonly agendaService = inject(AgendaService);
  private readonly clientesService = inject(ClientesService);
  private readonly procedimentosService = inject(ProcedimentosService);
  private readonly alertController = inject(AlertController);
  private readonly toastService = inject(ToastService);
  private readonly feedbackFormulario = inject(FeedbackFormularioService);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly rotuloAvaliacao = new RotuloAvaliacaoPipe();

  readonly clientes = signal<ClienteListaItemResponseDto[]>([]);
  readonly procedimentos = this.procedimentosService.procedimentos;
  readonly mesCalendario = signal(extrairMesDaData(new Date().toISOString()));
  readonly diasDisponiveis = signal<string[]>([]);
  readonly diasBloqueados = signal<string[]>([]);
  readonly carregandoDias = signal(false);
  readonly erroDias = signal<string | null>(null);
  readonly gradeCalendario = computed(() =>
    gerarGradeDoMes({
      mes: this.mesCalendario(),
      diasDisponiveis: this.diasDisponiveis(),
      diasBloqueados: this.diasBloqueados(),
      modoSalao: true,
    }),
  );
  readonly horarios = signal<HorariosLivresResponseDto['horarios']>([]);
  readonly avaliacao = signal<AvaliacaoHorarioAgendamentoResponseDto | null>(
    null,
  );
  readonly carregandoInicial = signal(true);
  readonly carregandoHorarios = signal(false);
  readonly avaliandoHorario = signal(false);
  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly erroInicial = signal<string | null>(null);
  readonly erroClientes = signal<string | null>(null);
  readonly erroHorarios = signal<string | null>(null);
  private readonly fusoHorario = signal<FusoHorarioBrasil | null>(null);
  readonly termoPesquisaCliente = signal('');
  readonly formularioClienteAberto = signal(false);
  readonly salvandoCliente = signal(false);
  readonly erroFormularioCliente = signal<string | null>(null);
  readonly etapaAberta = signal<1 | 2 | 3>(1);
  readonly etapaComErro = signal<1 | 2 | 3 | null>(null);
  readonly formatarDuracao = formatarDuracao;
  readonly formatarWhatsapp = formatarWhatsappInternacional;
  private requisicaoDiasId = 0;
  private requisicaoHorariosId = 0;
  private requisicaoAvaliacaoId = 0;
  // A lista de clientes é paginada; a selecionada pode não estar na página
  // carregada, então a tela guarda a própria referência.
  readonly clienteSelecionada = signal<ClienteResponseDto | null>(null);

  procedimentoSelecionado() {
    const procedimentoId = this.formulario.controls.procedimento_id.value;

    return (
      this.procedimentos().find(
        (procedimento) => procedimento.id === procedimentoId,
      ) ?? null
    );
  }

  resumoDataHorario(): string {
    const data = this.formulario.controls.data.value;
    const hora = this.formulario.controls.hora_inicio.value;

    if (!data) {
      return 'Escolha a data e um horário disponível.';
    }

    const [ano, mes, dia] = data.split('-').map(Number);
    const dataFormatada = new Intl.DateTimeFormat('pt-BR').format(
      new Date(ano, mes - 1, dia),
    );

    return hora ? `${dataFormatada} · ${hora}` : dataFormatada;
  }

  readonly procedimentosDisponiveis = computed(() =>
    [...this.procedimentos()].sort((a, b) => Number(b.ativo) - Number(a.ativo)),
  );

  readonly formulario = new FormGroup(
    {
      cliente_id: new FormControl('', { nonNullable: true }),
      procedimento_id: new FormControl('', { nonNullable: true }),
      data: new FormControl('', { nonNullable: true }),
      hora_inicio: new FormControl('', { nonNullable: true }),
      confirmar_excecoes: new FormControl(false, { nonNullable: true }),
    },
    {
      updateOn: 'change',
      validators: [zodValidator(criarAgendamentoSchema)],
    },
  );

  ngOnInit(): void {
    void this.carregarDadosIniciais();
  }

  async atualizarPesquisaCliente(
    valor: string | null | undefined,
  ): Promise<void> {
    this.termoPesquisaCliente.set(valor?.trim() ?? '');
    await this.carregarClientes();
  }

  selecionarCliente(cliente: ClienteResponseDto): void {
    this.formulario.controls.cliente_id.setValue(cliente.id);
    this.clienteSelecionada.set(cliente);
    this.etapaAberta.set(2);
    this.limparErroDaEtapa();

    if (this.termoPesquisaCliente()) {
      this.termoPesquisaCliente.set('');
      void this.carregarClientes();
    }
  }

  limparCliente(): void {
    this.formulario.controls.cliente_id.setValue('');
    this.clienteSelecionada.set(null);
  }

  alternarEtapa(etapa: 1 | 2 | 3): void {
    this.etapaAberta.set(etapa);
  }

  async selecionarProcedimento(): Promise<void> {
    if (this.formulario.controls.procedimento_id.value) {
      this.etapaAberta.set(3);
      this.limparErroDaEtapa();
    }

    await Promise.all([
      this.carregarDiasDisponiveis(),
      this.carregarHorarios(),
    ]);
  }

  mudarMesCalendario(mes: string): void {
    this.mesCalendario.set(mes);
    void this.carregarDiasDisponiveis();
  }

  selecionarDataCalendario(data: string): void {
    this.formulario.controls.data.setValue(data);
    this.formulario.controls.confirmar_excecoes.setValue(false);
    void this.carregarHorarios();
  }

  async carregarDiasDisponiveis(): Promise<void> {
    const procedimentoId = this.formulario.controls.procedimento_id.value;
    const mes = this.mesCalendario();
    const requisicaoId = ++this.requisicaoDiasId;

    if (!procedimentoId) {
      this.diasDisponiveis.set([]);
      this.diasBloqueados.set([]);
      this.carregandoDias.set(false);
      return;
    }

    this.carregandoDias.set(true);
    this.erroDias.set(null);

    try {
      const resposta = await this.agendamentosService.getDiasDisponiveis({
        procedimento_id: procedimentoId,
        mes,
      });

      if (requisicaoId !== this.requisicaoDiasId) {
        return;
      }

      const bloqueados = resposta.dias_bloqueados ?? [];
      this.diasDisponiveis.set(resposta.dias);
      this.diasBloqueados.set(bloqueados);

      const dataAtual = this.formulario.controls.data.value;
      if (dataAtual && bloqueados.includes(dataAtual)) {
        this.formulario.controls.data.setValue('');
        this.formulario.controls.hora_inicio.setValue('');
        this.horarios.set([]);
        this.avaliacao.set(null);
      }

      if (!this.formulario.controls.data.value && resposta.dias.length > 0) {
        this.formulario.controls.data.setValue(resposta.dias[0]);
        await this.carregarHorarios();
      }
    } catch (error) {
      if (requisicaoId !== this.requisicaoDiasId) {
        return;
      }

      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroDias.set(error.message);
    } finally {
      if (requisicaoId === this.requisicaoDiasId) {
        this.carregandoDias.set(false);
      }
    }
  }

  cancelarAgendamento(): void {
    const clienteId = this.route.snapshot.queryParamMap.get('cliente_id');

    // Veio do atalho da ficha: cancelar devolve para a ficha da cliente.
    void this.router.navigate(
      clienteId ? ['/painel/clientes', clienteId] : ['/painel/agenda'],
    );
  }

  abrirFormularioCliente(): void {
    this.erroFormularioCliente.set(null);
    this.formularioClienteAberto.set(true);
  }

  fecharFormularioCliente(): void {
    if (this.salvandoCliente()) {
      return;
    }

    this.formularioClienteAberto.set(false);
    this.erroFormularioCliente.set(null);
  }

  async salvarCliente(dados: CriarClienteDto): Promise<void> {
    this.salvandoCliente.set(true);
    this.erroFormularioCliente.set(null);

    try {
      const clienteCriado = await this.clientesService.setEntidade(dados);

      this.selecionarCliente(clienteCriado);
      this.formularioClienteAberto.set(false);
    } catch (error) {
      this.erroFormularioCliente.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível cadastrar a cliente.',
      );
    } finally {
      this.salvandoCliente.set(false);
    }
  }

  async carregarHorarios(): Promise<void> {
    const procedimentoId = this.formulario.controls.procedimento_id.value;
    const data = this.formulario.controls.data.value;
    const requisicaoId = ++this.requisicaoHorariosId;

    this.formulario.controls.hora_inicio.setValue('');
    this.horarios.set([]);
    this.avaliacao.set(null);

    if (!procedimentoId || !data) {
      this.carregandoHorarios.set(false);
      return;
    }

    this.carregandoHorarios.set(true);
    this.erroHorarios.set(null);
    this.erro.set(null);

    try {
      const resposta = await this.agendamentosService.getHorariosLivres({
        procedimento_id: procedimentoId,
        data,
      });

      if (requisicaoId === this.requisicaoHorariosId) {
        this.horarios.set(resposta.horarios);
      }
    } catch (error) {
      if (requisicaoId === this.requisicaoHorariosId) {
        if (!(error instanceof ApiError)) {
          throw error;
        }

        this.erroHorarios.set(error.message);
      }
    } finally {
      if (requisicaoId === this.requisicaoHorariosId) {
        this.carregandoHorarios.set(false);
      }
    }
  }

  async selecionarHorario(horaInicio: string): Promise<void> {
    this.formulario.controls.hora_inicio.setValue(horaInicio);
    this.formulario.controls.confirmar_excecoes.setValue(false);
    this.avaliacao.set(null);
    this.limparErroDaEtapa();

    if (!horaInicio) {
      ++this.requisicaoAvaliacaoId;
      this.avaliandoHorario.set(false);
      return;
    }

    await this.avaliarHorarioSelecionado();
  }

  async enviarFormulario(): Promise<void> {
    if (this.avaliandoHorario() || this.salvando()) {
      return;
    }

    this.formulario.markAllAsTouched();
    this.etapaComErro.set(null);

    const resultado = criarAgendamentoSchema.safeParse(
      this.formulario.getRawValue(),
    );

    if (!resultado.success) {
      this.avisarEtapaIncompleta();
      return;
    }

    const avaliacao = this.avaliacao();

    if (!avaliacao || avaliacao.status === 'indisponivel') {
      this.avisarErroNaEtapa({
        etapa: 3,
        mensagem: 'Escolha um horário disponível.',
      });
      return;
    }

    if (
      avaliacao.status === 'requer_confirmacao' &&
      !resultado.data.confirmar_excecoes
    ) {
      await this.confirmarEncaixeNoAlerta(avaliacao);
      return;
    }

    await this.criarAgendamento(resultado.data);
  }

  private avisarEtapaIncompleta(): void {
    const { cliente_id, procedimento_id } = this.formulario.getRawValue();

    if (!cliente_id) {
      this.avisarErroNaEtapa({ etapa: 1, mensagem: 'Selecione a cliente.' });
      return;
    }

    if (!procedimento_id) {
      this.avisarErroNaEtapa({
        etapa: 2,
        mensagem: 'Selecione o procedimento.',
      });
      return;
    }

    this.avisarErroNaEtapa({
      etapa: 3,
      mensagem: 'Escolha a data e o horário.',
    });
  }

  private avisarErroNaEtapa({
    etapa,
    mensagem,
  }: {
    etapa: 1 | 2 | 3;
    mensagem: string;
  }): void {
    this.erro.set(mensagem);
    this.etapaAberta.set(etapa);
    this.etapaComErro.set(etapa);
    this.feedbackFormulario.avisarCamposInvalidos({
      container: this.elementRef.nativeElement,
      mensagem,
    });
  }

  private limparErroDaEtapa(): void {
    this.etapaComErro.set(null);
    this.erro.set(null);
  }

  private async confirmarEncaixeNoAlerta(
    avaliacao: AvaliacaoHorarioAgendamentoResponseDto,
  ): Promise<void> {
    const mensagens = avaliacao.avisos
      .map((aviso) => this.rotuloAvaliacao.transform(aviso))
      .join(' ');
    const alerta = await this.alertController.create({
      header: 'Confirmar encaixe',
      message: mensagens || 'Este horário requer confirmação para agendar.',
      buttons: [
        {
          text: 'Voltar',
          role: 'cancel',
          handler: () => {
            this.formulario.controls.confirmar_excecoes.setValue(false);
          },
        },
        {
          text: 'Confirmar e agendar',
          handler: () => {
            this.formulario.controls.confirmar_excecoes.setValue(true);
            void this.enviarFormulario();
          },
        },
      ],
    });

    await alerta.present();
  }

  async carregarDadosIniciais(): Promise<void> {
    this.carregandoInicial.set(true);
    this.erroInicial.set(null);

    try {
      await Promise.all([
        this.buscarClientes(),
        this.procedimentosService.getLista(),
        this.preSelecionarCliente(),
      ]);
      this.preSelecionarData();

      if (
        this.formulario.controls.cliente_id.value &&
        this.formulario.controls.procedimento_id.value
      ) {
        this.etapaAberta.set(3);
        await Promise.all([
          this.carregarDiasDisponiveis(),
          this.carregarHorarios(),
        ]);
      }
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroInicial.set(error.message);
    } finally {
      this.carregandoInicial.set(false);
    }
  }

  private preSelecionarData(): void {
    const dataParam = this.route.snapshot.queryParamMap.get('data');

    if (dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam)) {
      this.formulario.controls.data.setValue(dataParam);
      this.mesCalendario.set(extrairMesDaData(dataParam));
      return;
    }

    const fusoHorario = this.fusoHorario();
    if (fusoHorario) {
      this.mesCalendario.set(
        extrairMesDaData(
          extrairDataCivil({ instante: new Date().toISOString(), fusoHorario }),
        ),
      );
    }
  }

  async carregarClientes(): Promise<void> {
    this.erroClientes.set(null);

    try {
      await this.buscarClientes();
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroClientes.set(error.message);
    }
  }

  private async buscarClientes(): Promise<void> {
    const busca = this.termoPesquisaCliente() || undefined;
    const pagina = await this.clientesService.getPagina({
      ...FILTROS_PADRAO_LISTA_CLIENTES,
      busca,
    });

    this.fusoHorario.set(pagina.fuso_horario);

    // Digitação rápida dispara consultas em sequência; resposta atrasada de
    // um termo antigo não sobrescreve a do termo atual.
    if (busca === (this.termoPesquisaCliente() || undefined)) {
      this.clientes.set(pagina.itens);
    }
  }

  // Atalho da ficha da cliente: chega com `?cliente_id=`. Cliente inativa ou
  // inexistente é ignorada e a tela segue sem seleção.
  private async preSelecionarCliente(): Promise<void> {
    const clienteId = this.route.snapshot.queryParamMap.get('cliente_id');

    if (!clienteId) {
      return;
    }

    try {
      const cliente = await this.clientesService.getFicha(clienteId);

      if (cliente.ativo) {
        this.selecionarCliente(cliente);
      }
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }
    }
  }

  async avaliarHorarioSelecionado(): Promise<void> {
    const procedimentoId = this.formulario.controls.procedimento_id.value;
    const data = this.formulario.controls.data.value;
    const horaInicio = this.formulario.controls.hora_inicio.value;

    if (!procedimentoId || !data || !horaInicio) {
      return;
    }

    const requisicaoId = ++this.requisicaoAvaliacaoId;
    this.erro.set(null);
    this.avaliandoHorario.set(true);

    try {
      const avaliacao = await this.agendamentosService.avaliarHorario({
        procedimento_id: procedimentoId,
        data,
        hora_inicio: horaInicio,
      });

      if (requisicaoId === this.requisicaoAvaliacaoId) {
        this.avaliacao.set(avaliacao);
      }
    } catch (error) {
      if (requisicaoId === this.requisicaoAvaliacaoId) {
        this.tratarErro(error);
      }
    } finally {
      if (requisicaoId === this.requisicaoAvaliacaoId) {
        this.avaliandoHorario.set(false);
      }
    }
  }

  private async criarAgendamento(dados: CriarAgendamentoDto): Promise<void> {
    this.salvando.set(true);
    this.erro.set(null);

    try {
      const agendamento = await this.agendamentosService.setEntidade(dados);
      const fusoHorario =
        this.fusoHorario() ?? 'America/Sao_Paulo';
      await this.toastService.sucesso(
        `Agendamento criado: ${formatarDataHoraCurta({
          instante: agendamento.inicio_em,
          fusoHorario,
        })}`,
      );

      const clienteId = this.route.snapshot.queryParamMap.get('cliente_id');
      if (clienteId) {
        void this.router.navigate(['/painel/clientes', clienteId]);
      } else {
        this.agendaService.solicitarDia(dados.data);
        void this.router.navigate(['/painel/agenda'], {
          queryParams: { data: dados.data },
        });
      }
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      // Outra pessoa pode ter ocupado o horário enquanto a tela era preenchida.
      if (error.status === 409) {
        await this.carregarHorarios();
      }

      this.avisarErroNaEtapa({ etapa: 3, mensagem: error.message });
    } finally {
      this.salvando.set(false);
    }
  }

  private tratarErro(error: unknown): void {
    if (!(error instanceof ApiError)) {
      throw error;
    }

    this.erro.set(error.message);
  }
}
