import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  DestroyRef,
  HostListener,
  inject,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  atualizarDisponibilidadeSemanalSchema,
  type AtualizarOverrideDisponibilidadeDto,
  type DisponibilidadeSemanalResponseDto,
  type OverrideDisponibilidadeResponseDto,
} from '@fluy/schema';
import {
  AlertController,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonList,
  IonModal,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonToggle,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  alertCircleOutline,
  calendarOutline,
  copyOutline,
  trashOutline,
  checkmarkOutline,
  createOutline,
} from 'ionicons/icons';
import { ApiError } from '@app/core/errors/api-error';
import type { PodeDesativarPagina } from '@app/core/guards/alteracoes-nao-salvas.guard';
import type { JanelaSemanalFormulario } from '@app/features/salao/disponibilidade/contracts';
import { DIAS_SEMANA } from '@app/features/salao/disponibilidade/disponibilidade.data';
import { ModalDiaEspecialComponent } from '@app/features/salao/disponibilidade/components/modal-dia-especial/modal-dia-especial.component';
import { DisponibilidadeService } from '@app/features/salao/disponibilidade/services/disponibilidade.service';
import {
  adicionarDiasIso,
  calcularProximoIntervalo,
  dividirComPausa,
  extrairDiasComErro,
  formatarDataDiaEspecial,
  formatarListaDias,
  formatarResumoDiaEspecial,
  obterDataHojeIso,
  serializarJanelas,
} from '@app/features/salao/disponibilidade/utils/disponibilidade-utils';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';
import { RetornoService } from '@app/shared/services/retorno.service';
import { ToastService } from '@app/shared/services/toast.service';

@Component({
  selector: 'app-disponibilidade',
  templateUrl: './disponibilidade.page.html',
  styleUrls: ['./disponibilidade.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    HeaderComponent,
    ModalDiaEspecialComponent,
    NavegacaoPainelComponent,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonCheckbox,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonList,
    IonModal,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    IonToggle,
    CommonModule,
    ReactiveFormsModule,
  ],
})
export class DisponibilidadePage implements OnInit, PodeDesativarPagina {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly disponibilidadeService = inject(DisponibilidadeService);
  private readonly alertController = inject(AlertController);
  private readonly toastService = inject(ToastService);
  private readonly feedbackFormulario = inject(FeedbackFormularioService);
  private readonly retornoService = inject(RetornoService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('selectProfissional') private selectProfissional?: IonSelect;

  private readonly janelasGuardadasPorDia = new Map<
    number,
    Array<{ hora_inicio: string; hora_fim: string }>
  >();
  private timeoutDestaque: ReturnType<typeof setTimeout> | null = null;

  readonly profissionais = this.disponibilidadeService.profissionais;
  readonly profissionaisAtivos = computed(() =>
    this.profissionais().filter((profissional) => profissional.ativo),
  );
  readonly disponibilidadeSemanal =
    this.disponibilidadeService.disponibilidadeSemanal;
  readonly overrides = this.disponibilidadeService.overrides;
  readonly dataHoje = signal(obterDataHojeIso());
  readonly fimJanelaOverrides = signal(
    adicionarDiasIso({ data: this.dataHoje(), dias: 30 }),
  );
  readonly carregandoMaisOverrides = signal(false);
  readonly podeCarregarMaisOverrides = computed(
    () =>
      this.fimJanelaOverrides() <
      adicionarDiasIso({ data: this.dataHoje(), dias: 365 }),
  );
  readonly modalDiaEspecialAberto = signal(false);
  readonly overrideEmEdicao = signal<OverrideDisponibilidadeResponseDto | null>(
    null,
  );
  readonly salvandoDiaEspecial = signal(false);
  readonly erroModalDiaEspecial = signal<string | null>(null);
  readonly removendoDataEspecial = signal<string | null>(null);
  readonly diasEspeciaisFuturos = computed(() => {
    const hoje = this.dataHoje();
    return this.overrides()
      .filter((item) => item.data >= hoje)
      .map((item) => ({
        ...item,
        dataFormatada: formatarDataDiaEspecial(item.data),
        resumo: formatarResumoDiaEspecial(item),
      }));
  });
  readonly voltarPara = signal('/painel/agenda');
  readonly profissionalSelecionadoId = signal<string | null>(null);
  readonly carregando = signal(true);
  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly erroFormulario = signal<string | null>(null);
  readonly janelasFormulario = signal<JanelaSemanalFormulario[]>([]);
  readonly versaoFormulario = signal(0);
  readonly snapshotSalvo = signal('[]');
  private jaVisitada = false;
  readonly diaEmEdicao = signal<number | null>(null);
  readonly diasComErro = signal<number[]>([]);
  readonly diasDestacados = signal<number[]>([]);
  readonly diaOrigemCopia = signal<number | null>(null);
  readonly diasDestinoCopia = signal<number[]>([]);

  readonly modalCopiaAberto = computed(() => this.diaOrigemCopia() !== null);

  readonly nomeDiaOrigemCopia = computed(() => {
    const origem = this.diaOrigemCopia();
    return (
      DIAS_SEMANA.find((dia) => dia.valor === origem)?.nome ?? 'este dia'
    );
  });

  readonly diasDisponiveisParaCopia = computed(() => {
    const origem = this.diaOrigemCopia();
    return DIAS_SEMANA.filter((dia) => dia.valor !== origem);
  });

  readonly alterado = computed(() => {
    this.versaoFormulario();
    const atual = serializarJanelas(
      this.janelasFormulario().map((janela) => janela.getRawValue()),
    );
    return atual !== this.snapshotSalvo();
  });

  readonly nenhumDiaAberto = computed(
    () => this.janelasFormulario().length === 0,
  );

  readonly diasSemana = computed(() => {
    this.versaoFormulario();
    const janelas = this.janelasFormulario();

    return DIAS_SEMANA.map((dia) => {
      const janelasDoDia = janelas.filter(
        (janela) => janela.controls.dia_semana.value === dia.valor,
      );
      const resumo = janelasDoDia
        .map(
          (janela) =>
            `${janela.controls.hora_inicio.value} – ${janela.controls.hora_fim.value}`,
        )
        .join(' · ');

      return {
        ...dia,
        janelas: janelasDoDia,
        resumo,
      };
    });
  });

  constructor() {
    addIcons({
      addOutline,
      alertCircleOutline,
      calendarOutline,
      checkmarkOutline,
      copyOutline,
      createOutline,
      trashOutline,
    });

    this.destroyRef.onDestroy(() => {
      if (this.timeoutDestaque) {
        clearTimeout(this.timeoutDestaque);
      }
    });
  }

  ionViewWillEnter(): void {
    this.voltarPara.set(
      this.retornoService.obterDestino() ?? '/painel/agenda',
    );

    // O Ionic mantém a página viva ao trocar de seção: sem recarregar, ela
    // voltaria com os horários que a pessoa mandou descartar.
    const profissionalId = this.profissionalSelecionadoId();
    if (this.jaVisitada && profissionalId && !this.alterado()) {
      this.limparEstadoTransitorio();
      void this.carregarDisponibilidade(profissionalId);
    }
    this.jaVisitada = true;
  }

  ngOnInit(): void {
    void this.carregarPagina();
  }

  @HostListener('window:beforeunload', ['$event'])
  aoFecharAba(event: BeforeUnloadEvent): void {
    if (this.alterado()) {
      event.preventDefault();
    }
  }

  async podeSair(): Promise<boolean> {
    if (!this.alterado()) {
      return true;
    }

    const descartar = await this.confirmarDescarteAlteracoes(
      'Você fez alterações nos horários que ainda não foram salvas. Deseja sair mesmo assim?',
    );

    if (descartar) {
      this.snapshotSalvo.set(
        serializarJanelas(
          this.janelasFormulario().map((janela) => janela.getRawValue()),
        ),
      );
    }
    return descartar;
  }

  async selecionarProfissional(profissionalId: string): Promise<void> {
    const atualId = this.profissionalSelecionadoId();

    if (!profissionalId || profissionalId === atualId || this.salvando()) {
      return;
    }

    if (this.alterado()) {
      const confirmar = await this.confirmarDescarteAlteracoes(
        'Você tem alterações não salvas para este profissional. Deseja descartá-las e trocar de profissional?',
      );

      if (!confirmar) {
        if (this.selectProfissional && atualId) {
          this.selectProfissional.value = atualId;
        }
        return;
      }
    }

    this.profissionalSelecionadoId.set(profissionalId);
    await this.carregarDisponibilidade(profissionalId);
  }

  adicionarIntervalo(diaSemana: number): void {
    const janelasDoDia = this.janelasFormulario()
      .filter((janela) => janela.controls.dia_semana.value === diaSemana)
      .map((janela) => janela.getRawValue());
    const proximo = calcularProximoIntervalo(janelasDoDia);

    if (!proximo) {
      const mensagem =
        'Não há horário disponível após o último período deste dia.';
      this.erroFormulario.set(mensagem);
      void this.toastService.erro(mensagem).catch(() => {});
      return;
    }

    this.janelasFormulario.update((janelas) => [
      ...janelas,
      this.criarJanelaFormulario({
        diaSemana,
        horaInicio: proximo.hora_inicio,
        horaFim: proximo.hora_fim,
      }),
    ]);
    this.limparFeedbacksDeEdicao(diaSemana);
  }

  adicionarPausa(janela: JanelaSemanalFormulario): void {
    const diaSemana = janela.controls.dia_semana.value;
    const partes = dividirComPausa(janela.getRawValue());

    if (!partes) {
      void this.toastService
        .erro('Este período é curto demais para uma pausa.')
        .catch(() => {});
      return;
    }

    this.janelasFormulario.update((janelas) =>
      janelas.flatMap((atual) =>
        atual === janela
          ? partes.map((parte) =>
              this.criarJanelaFormulario({
                diaSemana,
                horaInicio: parte.hora_inicio,
                horaFim: parte.hora_fim,
              }),
            )
          : [atual],
      ),
    );
    this.limparFeedbacksDeEdicao(diaSemana);
  }

  removerIntervalo(janelaRemovida: JanelaSemanalFormulario): void {
    const diaSemana = janelaRemovida.controls.dia_semana.value;
    this.janelasFormulario.update((janelas) =>
      janelas.filter((janela) => janela !== janelaRemovida),
    );
    this.limparFeedbacksDeEdicao(diaSemana);
  }

  alterarDiaAtivo({
    diaSemana,
    ativo,
  }: {
    diaSemana: number;
    ativo: boolean;
  }): void {
    const janelasDoDia = this.janelasFormulario().filter(
      (janela) => janela.controls.dia_semana.value === diaSemana,
    );

    if (ativo && janelasDoDia.length === 0) {
      const guardadas = this.janelasGuardadasPorDia.get(diaSemana);
      const novasJanelas =
        guardadas && guardadas.length > 0
          ? guardadas.map((janela) =>
              this.criarJanelaFormulario({
                diaSemana,
                horaInicio: janela.hora_inicio,
                horaFim: janela.hora_fim,
              }),
            )
          : [
              this.criarJanelaFormulario({
                diaSemana,
                horaInicio: '09:00',
                horaFim: '18:00',
              }),
            ];

      this.janelasFormulario.update((janelas) => [...janelas, ...novasJanelas]);
      this.diaEmEdicao.set(diaSemana);
      this.limparFeedbacksDeEdicao(diaSemana);
      return;
    }

    if (!ativo && janelasDoDia.length > 0) {
      this.janelasGuardadasPorDia.set(
        diaSemana,
        janelasDoDia.map((janela) => ({
          hora_inicio: janela.controls.hora_inicio.value,
          hora_fim: janela.controls.hora_fim.value,
        })),
      );
      this.janelasFormulario.update((janelas) =>
        janelas.filter(
          (janela) => janela.controls.dia_semana.value !== diaSemana,
        ),
      );
      if (this.diaEmEdicao() === diaSemana) {
        this.diaEmEdicao.set(null);
      }
      this.limparFeedbacksDeEdicao(diaSemana);
    }
  }

  abrirModalCopia(diaSemana: number): void {
    this.diaOrigemCopia.set(diaSemana);
    this.diasDestinoCopia.set([]);
  }

  fecharModalCopia(): void {
    this.diaOrigemCopia.set(null);
    this.diasDestinoCopia.set([]);
  }

  alternarDiaDestino({
    diaSemana,
    marcado,
  }: {
    diaSemana: number;
    marcado: boolean;
  }): void {
    this.diasDestinoCopia.update((atual) =>
      marcado
        ? atual.includes(diaSemana)
          ? atual
          : [...atual, diaSemana]
        : atual.filter((dia) => dia !== diaSemana),
    );
  }

  selecionarDiasUteisCopia(): void {
    const origem = this.diaOrigemCopia();
    const diasUteis = DIAS_SEMANA.filter(
      (dia) => dia.diaUtil && dia.valor !== origem,
    ).map((dia) => dia.valor);
    this.diasDestinoCopia.set(diasUteis);
  }

  selecionarTodosDiasCopia(): void {
    const origem = this.diaOrigemCopia();
    const todos = DIAS_SEMANA.filter((dia) => dia.valor !== origem).map(
      (dia) => dia.valor,
    );
    this.diasDestinoCopia.set(todos);
  }

  confirmarCopia(): void {
    const origem = this.diaOrigemCopia();
    const destinos = this.diasDestinoCopia();

    if (origem === null || destinos.length === 0) {
      return;
    }

    const janelasOrigem = this.janelasFormulario().filter(
      (janela) => janela.controls.dia_semana.value === origem,
    );

    const janelasCopiadas = destinos.flatMap((diaDestino) =>
      janelasOrigem.map((janela) =>
        this.criarJanelaFormulario({
          diaSemana: diaDestino,
          horaInicio: janela.controls.hora_inicio.value,
          horaFim: janela.controls.hora_fim.value,
        }),
      ),
    );

    this.janelasFormulario.update((janelas) => [
      ...janelas.filter(
        (janela) => !destinos.includes(janela.controls.dia_semana.value),
      ),
      ...janelasCopiadas,
    ]);

    const textoDias = formatarListaDias(destinos);
    const mensagem = `Horários copiados para ${textoDias}.`;

    this.erroFormulario.set(null);
    this.diasComErro.set([]);
    this.destacarDiasCopiados(destinos);
    this.versaoFormulario.update((v) => v + 1);
    this.fecharModalCopia();
    void this.toastService.info(mensagem).catch(() => {});
  }

  async salvarDisponibilidade(): Promise<void> {
    const profissionalId = this.profissionalSelecionadoId();

    if (this.salvando()) {
      return;
    }

    if (!profissionalId) {
      const mensagem =
        'Nenhum profissional ativo disponível para salvar horários.';
      this.erroFormulario.set(mensagem);
      void this.toastService.erro(mensagem).catch(() => {});
      return;
    }

    this.erroFormulario.set(null);
    this.diasComErro.set([]);
    this.janelasFormulario().forEach((janela) => janela.markAllAsTouched());

    const janelasBrutas = this.janelasFormulario().map((janela) =>
      janela.getRawValue(),
    );

    // O schema compartilhado garante as mesmas regras de horario e
    // sobreposicao usadas pelo backend.
    const resultado = atualizarDisponibilidadeSemanalSchema.safeParse({
      janelas: janelasBrutas,
    });

    if (!resultado.success) {
      const dias = extrairDiasComErro({
        issues: resultado.error.issues,
        janelas: janelasBrutas,
      });
      this.diasComErro.set(dias);
      if (dias.length > 0) {
        this.diaEmEdicao.set(dias[0]);
      }
      const mensagem =
        resultado.error.issues[0]?.message ?? 'Revise os horários informados.';
      this.erroFormulario.set(mensagem);
      this.feedbackFormulario.avisarCamposInvalidos({
        container: this.elementRef.nativeElement,
        mensagem,
      });
      return;
    }

    this.salvando.set(true);

    try {
      const disponibilidade = await this.disponibilidadeService.updateEntidade(
        profissionalId,
        resultado.data,
      );

      this.janelasGuardadasPorDia.clear();
      this.preencherFormulario(disponibilidade);
      this.diaEmEdicao.set(null);
      void this.toastService
        .sucesso('Horários salvos')
        .catch(() => {});
      await this.retornoService.voltarParaOrigem();
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroFormulario.set(error.message);
      void this.toastService.erro(error.message).catch(() => {});
    } finally {
      this.salvando.set(false);
    }
  }

  async cancelarAlteracoes(): Promise<void> {
    const profissionalId = this.profissionalSelecionadoId();

    if (!profissionalId || this.carregando() || this.salvando()) {
      return;
    }

    if (this.alterado()) {
      const confirmar = await this.confirmarDescarteAlteracoes(
        'Deseja descartar as alterações não salvas e voltar aos horários salvos?',
      );

      if (!confirmar) {
        return;
      }
    }

    this.limparEstadoTransitorio();
    await this.carregarDisponibilidade(profissionalId);
  }

  async carregarPagina(): Promise<void> {
    this.carregando.set(true);
    this.erro.set(null);
    this.limparEstadoTransitorio();

    try {
      const profissionais = await this.disponibilidadeService.getLista();

      // Profissionais inativos continuam na resposta, mas nao devem ser
      // selecionados automaticamente para configurar novos horarios.
      const primeiroProfissionalAtivo = profissionais.find(
        (profissional) => profissional.ativo,
      );

      if (primeiroProfissionalAtivo) {
        const hoje = obterDataHojeIso();
        this.dataHoje.set(hoje);
        this.profissionalSelecionadoId.set(primeiroProfissionalAtivo.id);
        const fimInicial = adicionarDiasIso({ data: hoje, dias: 30 });
        this.fimJanelaOverrides.set(fimInicial);
        const [disponibilidade] = await Promise.all([
          this.disponibilidadeService.getEntidade(primeiroProfissionalAtivo.id),
          this.disponibilidadeService.getListaOverrides(
            primeiroProfissionalAtivo.id,
            { data_inicio: hoje, data_fim: fimInicial },
          ),
        ]);
        this.preencherFormulario(disponibilidade);
      } else {
        this.profissionalSelecionadoId.set(null);
        this.disponibilidadeService.limparOverrides();
        this.janelasFormulario.set([]);
        this.snapshotSalvo.set('[]');
      }
    } catch (error) {
      this.tratarErro(error);
    } finally {
      this.carregando.set(false);
    }
  }

  abrirNovoDiaEspecial(): void {
    this.dataHoje.set(obterDataHojeIso());
    this.overrideEmEdicao.set(null);
    this.erroModalDiaEspecial.set(null);
    this.modalDiaEspecialAberto.set(true);
  }

  editarDiaEspecial(override: OverrideDisponibilidadeResponseDto): void {
    this.dataHoje.set(obterDataHojeIso());
    this.overrideEmEdicao.set(override);
    this.erroModalDiaEspecial.set(null);
    this.modalDiaEspecialAberto.set(true);
  }

  fecharModalDiaEspecial(): void {
    if (this.salvandoDiaEspecial()) {
      return;
    }

    this.aoDispensarModalDiaEspecial();
  }

  aoDispensarModalDiaEspecial(): void {
    this.modalDiaEspecialAberto.set(false);
    this.overrideEmEdicao.set(null);
    this.erroModalDiaEspecial.set(null);
  }

  async salvarDiaEspecial({
    data,
    dados,
  }: {
    data: string;
    dados: AtualizarOverrideDisponibilidadeDto;
  }): Promise<void> {
    const profissionalId = this.profissionalSelecionadoId();
    if (!profissionalId || this.salvandoDiaEspecial()) {
      return;
    }

    this.salvandoDiaEspecial.set(true);
    this.erroModalDiaEspecial.set(null);

    try {
      const resposta = await this.disponibilidadeService.setOverride(
        profissionalId,
        data,
        dados,
      );
      this.modalDiaEspecialAberto.set(false);
      this.overrideEmEdicao.set(null);
      void this.toastService
        .sucesso('Dia especial salvo com sucesso.')
        .catch(() => {});

      const agendamentosAtivos = resposta.agendamentos_ativos_no_dia ?? 0;
      if (agendamentosAtivos > 0) {
        await this.exibirAvisoAgendamentosNoDia(agendamentosAtivos);
      }
    } catch (error) {
      const mensagem =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível salvar o dia especial. Tente novamente.';
      this.erroModalDiaEspecial.set(mensagem);
    } finally {
      this.salvandoDiaEspecial.set(false);
    }
  }

  async confirmarRemocaoDiaEspecial(
    override: OverrideDisponibilidadeResponseDto,
  ): Promise<void> {
    const profissionalId = this.profissionalSelecionadoId();
    if (!profissionalId || this.removendoDataEspecial()) {
      return;
    }

    const alerta = await this.alertController.create({
      header: 'Voltar ao horário normal',
      message: `Deseja remover o dia especial de ${formatarDataDiaEspecial(override.data)} e voltar ao horário semanal?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Remover', role: 'confirm' },
      ],
    });

    await alerta.present();
    const { role } = await alerta.onDidDismiss();

    if (role !== 'confirm') {
      return;
    }

    this.removendoDataEspecial.set(override.data);

    try {
      await this.disponibilidadeService.deleteOverride(
        profissionalId,
        override.data,
      );
      void this.toastService
        .sucesso('Dia especial removido.')
        .catch(() => {});
    } catch (error) {
      const mensagem =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível remover o dia especial.';
      void this.toastService.erro(mensagem).catch(() => {});
    } finally {
      this.removendoDataEspecial.set(null);
    }
  }

  async carregarMaisDiasEspeciais(): Promise<void> {
    const profissionalId = this.profissionalSelecionadoId();
    if (!profissionalId || this.carregandoMaisOverrides()) {
      return;
    }

    this.carregandoMaisOverrides.set(true);
    const proximoInicio = adicionarDiasIso({
      data: this.fimJanelaOverrides(),
      dias: 1,
    });
    const proximoFim = adicionarDiasIso({
      data: proximoInicio,
      dias: 30,
    });

    try {
      await this.disponibilidadeService.carregarMaisOverrides({
        profissionalId,
        periodo: { data_inicio: proximoInicio, data_fim: proximoFim },
      });
      if (this.profissionalSelecionadoId() === profissionalId) {
        this.fimJanelaOverrides.set(proximoFim);
      }
    } catch (error) {
      const mensagem =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível carregar mais dias especiais.';
      void this.toastService.erro(mensagem).catch(() => {});
    } finally {
      this.carregandoMaisOverrides.set(false);
    }
  }

  private async exibirAvisoAgendamentosNoDia(total: number): Promise<void> {
    const mensagem =
      total === 1
        ? 'Você tem 1 agendamento neste dia. Ele não será cancelado automaticamente.'
        : `Você tem ${total} agendamentos neste dia. Eles não serão cancelados automaticamente.`;

    const alerta = await this.alertController.create({
      header: 'Agendamentos neste dia',
      message: mensagem,
      buttons: ['Entendi'],
    });

    await alerta.present();
  }

  private async carregarDisponibilidade(profissionalId: string): Promise<void> {
    this.carregando.set(true);
    this.erro.set(null);
    this.limparEstadoTransitorio();

    try {
      const hoje = obterDataHojeIso();
      this.dataHoje.set(hoje);
      const fimInicial = adicionarDiasIso({ data: hoje, dias: 30 });
      this.fimJanelaOverrides.set(fimInicial);
      const [disponibilidade] = await Promise.all([
        this.disponibilidadeService.getEntidade(profissionalId),
        this.disponibilidadeService.getListaOverrides(profissionalId, {
          data_inicio: hoje,
          data_fim: fimInicial,
        }),
      ]);
      this.preencherFormulario(disponibilidade);
    } catch (error) {
      this.tratarErro(error);
    } finally {
      this.carregando.set(false);
    }
  }

  private limparEstadoTransitorio(): void {
    if (this.timeoutDestaque) {
      clearTimeout(this.timeoutDestaque);
      this.timeoutDestaque = null;
    }

    this.diaEmEdicao.set(null);
    this.diasDestacados.set([]);
    this.diasComErro.set([]);
    this.erroFormulario.set(null);
    this.modalDiaEspecialAberto.set(false);
    this.overrideEmEdicao.set(null);
    this.erroModalDiaEspecial.set(null);
    this.removendoDataEspecial.set(null);
    this.janelasGuardadasPorDia.clear();
  }

  private async confirmarDescarteAlteracoes(mensagem: string): Promise<boolean> {
    const alerta = await this.alertController.create({
      header: 'Alterações não salvas',
      message: mensagem,
      buttons: [
        { text: 'Ficar', role: 'cancel' },
        { text: 'Descartar', role: 'confirm' },
      ],
    });

    await alerta.present();
    const { role } = await alerta.onDidDismiss();
    return role === 'confirm';
  }

  private limparFeedbacksDeEdicao(diaSemana: number): void {
    this.erroFormulario.set(null);
    this.diasComErro.update((dias) => dias.filter((dia) => dia !== diaSemana));
    this.versaoFormulario.update((v) => v + 1);
  }

  private destacarDiasCopiados(dias: number[]): void {
    if (this.timeoutDestaque) {
      clearTimeout(this.timeoutDestaque);
    }

    this.diasDestacados.set(dias);
    this.timeoutDestaque = setTimeout(() => {
      this.diasDestacados.set([]);
      this.timeoutDestaque = null;
    }, 4000);
  }

  private tratarErro(error: unknown): void {
    if (!(error instanceof ApiError)) {
      throw error;
    }

    this.erro.set(error.message);
  }

  private preencherFormulario(
    disponibilidade: DisponibilidadeSemanalResponseDto,
  ): void {
    this.janelasFormulario.set(
      disponibilidade.janelas.map((janela): JanelaSemanalFormulario =>
        this.criarJanelaFormulario({
          diaSemana: janela.dia_semana,
          horaInicio: janela.hora_inicio,
          horaFim: janela.hora_fim,
        }),
      ),
    );
    this.snapshotSalvo.set(serializarJanelas(disponibilidade.janelas));
    this.versaoFormulario.update((v) => v + 1);
  }

  private criarJanelaFormulario({
    diaSemana,
    horaInicio,
    horaFim,
  }: {
    diaSemana: number;
    horaInicio: string;
    horaFim: string;
  }): JanelaSemanalFormulario {
    const grupo = new FormGroup({
      dia_semana: new FormControl(diaSemana, { nonNullable: true }),
      hora_inicio: new FormControl(horaInicio, { nonNullable: true }),
      hora_fim: new FormControl(horaFim, { nonNullable: true }),
    });

    grupo.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.erroFormulario.set(null);
        this.diasComErro.update((dias) =>
          dias.filter((dia) => dia !== diaSemana),
        );
        this.versaoFormulario.update((v) => v + 1);
      });

    return grupo;
  }
}
