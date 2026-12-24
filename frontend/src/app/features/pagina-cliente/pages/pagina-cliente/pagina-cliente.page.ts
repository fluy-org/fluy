import { CheckoutService } from '@app/features/pagina-cliente/services/checkout.service';
import {
  ChangeDetectionStrategy,
  computed,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
  effect,
  untracked,
  viewChild,
  ElementRef,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  type AgendamentoPublicoDetalheResponseDto,
  formatarEnderecoSalao,
  type ProcedimentoPublicoResponseDto,
  type HorariosLivresResponseDto,
  identificarClientePublicaSchema,
  type SessaoClientePublicaResponseDto,
} from '@fluy/schema';
import type { InfiniteScrollCustomEvent } from '@ionic/angular';
import {
  AlertController,
  IonButton,
  IonCheckbox,
  IonContent,
  IonIcon,
  IonInput,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import type {
  EstadoPaginaCliente,
  ReferenciaAgendamentoVisual,
} from '@app/features/pagina-cliente/contracts';
import { formatarWhatsappInternacional } from '@fluy/schema';
import { CabecalhoPublicoComponent } from '@app/features/pagina-cliente/components/cabecalho-publico/cabecalho-publico.component';
import { CatalogoProcedimentosComponent } from '@app/features/pagina-cliente/components/catalogo-procedimentos/catalogo-procedimentos.component';
import { EscolhaHorarioComponent } from '@app/shared/components/escolha-horario/escolha-horario.component';
import {
  ConfirmacaoAgendamentoComponent,
  type ConfirmacaoAgendamentoEvento,
} from '@app/features/pagina-cliente/components/confirmacao-agendamento/confirmacao-agendamento.component';
import { MeusAgendamentosComponent } from '@app/features/pagina-cliente/components/meus-agendamentos/meus-agendamentos.component';
import { HistoricoEtapasService } from '@app/features/pagina-cliente/services/historico-etapas.service';
import { PaginaClienteService } from '@app/features/pagina-cliente/services/pagina-cliente.service';
import { gerarUrlMapaSalao, gerarUrlWhatsapp } from '@app/shared/utils/salao-utils';
import {
  aceitaWhatsappOffline,
  avaliarRegraPagamentoCliente,
  gerarMensagemWhatsappPagamento,
} from '@app/features/pagina-cliente/pagina-cliente-utils';
import { ApiError } from '@app/core/errors/api-error';
import { CentralAvisosComponent } from '@app/features/avisos/components/central-avisos/central-avisos.component';
import { FieldErrorComponent } from '@app/shared/components/field-error/field-error.component';
import { CampoWhatsappComponent } from '@app/shared/components/campo-whatsapp/campo-whatsapp.component';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowBackOutline,
  calendarOutline,
  checkmarkCircleOutline,
  locationOutline,
  logoWhatsapp,
} from 'ionicons/icons';
import { CalendarioAgendamentoService } from '@app/features/avisos/services/calendario-agendamento.service';
import {
  adicionarMesesNoMes,
  extrairMesDaData,
  gerarGradeDoMes,
} from '@app/shared/utils/calendario';
import { formatarDataPorExtenso } from '@app/shared/utils/formatacao';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';
import { aplicarErrosZodNoFormulario } from '@app/shared/utils/zod-form-errors';

@Component({
  selector: 'app-pagina-cliente-page',
  standalone: true,
  imports: [
    CabecalhoPublicoComponent,
    CatalogoProcedimentosComponent,
    EscolhaHorarioComponent,
    ConfirmacaoAgendamentoComponent,
    MeusAgendamentosComponent,
    CentralAvisosComponent,
    CampoWhatsappComponent,
    FieldErrorComponent,
    IonButton,
    IonCheckbox,
    IonContent,
    IonIcon,
    IonInput,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonSpinner,
    IonText,
    ReactiveFormsModule,
  ],
  templateUrl: './pagina-cliente.page.html',
  styleUrls: ['./pagina-cliente.page.scss'],
  providers: [HistoricoEtapasService],
  host: { '(window:popstate)': 'aoNavegarNoHistorico()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginaClientePage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly checkout = inject(CheckoutService);
  private readonly route = inject(ActivatedRoute);
  private readonly paginaClienteService = inject(PaginaClienteService);
  private readonly alertController = inject(AlertController);
  private readonly calendarioService = inject(CalendarioAgendamentoService);
  private readonly feedbackFormulario = inject(FeedbackFormularioService);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly historicoEtapas = inject(HistoricoEtapasService);

  private readonly conteudo = viewChild(IonContent);

  // Com o pagamento aberto por cima, esta página continua viva e não pode mexer
  // no histórico.
  private readonly visivel = signal(false);

  private versaoPagina = 0;
  private versaoDiasDisponiveis = 0;
  private versaoHorarios = 0;
  readonly formatarEndereco = formatarEnderecoSalao;
  readonly gerarUrlMapa = gerarUrlMapaSalao;
  readonly formatarDataPorExtenso = formatarDataPorExtenso;

  obterUrlWhatsapp(numero: string): string {
    return gerarUrlWhatsapp({ numero }) ?? '';
  }

  readonly mostrarBotaoWhatsappPagamentoFinal = computed(() => {
    const salao = this.salao();
    const procedimento = this.procedimentoSelecionado();
    if (!salao || !procedimento || procedimento.preco <= 0) return false;
    return aceitaWhatsappOffline(salao.forma_pagamento_offline);
  });

  readonly urlWhatsappPagamentoFinal = computed(() => {
    const salao = this.salao();
    const procedimento = this.procedimentoSelecionado();
    const data = this.dataSelecionada();
    const hora = this.horaSelecionada();
    if (!salao || !procedimento || !data || !hora) return '';
    return (
      gerarUrlWhatsapp({
        numero: salao.contato_whatsapp,
        mensagem: gerarMensagemWhatsappPagamento({
          procedimento: procedimento.nome,
          data,
          hora,
          valor: procedimento.preco,
        }),
      }) ?? ''
    );
  });

  abrirMeusAgendamentosAposConfirmar(): void {
    this.fecharAgendamentoConfirmado();
    void this.abrirMeusAgendamentos();
  }
  ionViewDidEnter(): void {
    this.visivel.set(true);
  }

  ionViewWillLeave(): void {
    this.visivel.set(false);
    this.versaoPagina++;
  }

  readonly contextosCheckout = computed(() => {
    this.checkout.contexto();
    const subdominio = this.subdominio();
    const agora = Date.now();
    const cliente = this.cliente();
    return this.checkout.listarContextos().filter((c) => {
      if (c.subdominio !== subdominio) return false;
      if (!c.reserva.expira_em) return false;
      const expiraEm = new Date(c.reserva.expira_em).getTime();
      if (expiraEm <= agora) return false;
      if (cliente && c.clienteWhatsapp && c.clienteWhatsapp !== cliente.whatsapp) {
        return false;
      }
      return true;
    });
  });
  retomarCheckout(id: string): void {
    void this.router.navigate(['/s', this.obterSubdominio(), 'checkout', id]);
  }

  readonly salao = this.paginaClienteService.salao;
  readonly subdominio = signal('');
  readonly credencialCliente = signal<string | null>(null);
  readonly estado = signal<EstadoPaginaCliente>('carregando');
  readonly salaoInexistente = signal(false);
  readonly formatarWhatsapp = formatarWhatsappInternacional;
  readonly cliente = signal<SessaoClientePublicaResponseDto['cliente']>(null);
  readonly identificando = signal(false);
  readonly erroIdentificacao = signal<string | null>(null);
  readonly exibirFormulario = signal(false);
  readonly exibirPrivacidade = signal(false);
  readonly catalogoAberto = signal(false);
  readonly carregandoCatalogo = signal(false);
  readonly erroCatalogo = signal<string | null>(null);
  readonly procedimentoSelecionado =
    signal<ProcedimentoPublicoResponseDto | null>(null);
  readonly procedimentos = this.paginaClienteService.procedimentos;
  readonly escolhendoHorario = signal(false);
  readonly mesDoCalendario = signal('');
  readonly diasDisponiveis = signal<string[] | null>(null);
  readonly carregandoDias = signal(false);
  readonly mesSemVagas = computed(() => {
    const dias = this.diasDisponiveis();
    return dias !== null && dias.length === 0;
  });
  readonly proximoMesComVaga = signal<string | null>(null);
  readonly buscandoProximoMes = signal(false);
  readonly dataSelecionada = signal('');
  readonly horaSelecionada = signal<string | null>(null);
  readonly gradeDoCalendario = computed(() => {
    const mes = this.mesDoCalendario();
    return mes
      ? gerarGradeDoMes({ mes, diasDisponiveis: this.diasDisponiveis() })
      : [];
  });
  readonly horarios = signal<HorariosLivresResponseDto['horarios']>([]);
  readonly carregandoHorarios = signal(false);
  readonly erroHorarios = signal<string | null>(null);
  readonly revisandoAgendamento = signal(false);
  readonly salvandoAgendamento = signal(false);
  readonly erroAgendamento = signal<string | null>(null);
  readonly agendamentoCriado = signal(false);
  readonly agendamentoCriadoId = signal<string | null>(null);
  readonly baixandoCalendario = signal(false);
  readonly erroCalendario = signal<string | null>(null);
  readonly meusAgendamentosAberto = signal(false);
  readonly carregandoAgendamentos = signal(false);
  readonly erroAgendamentos = signal<string | null>(null);
  readonly detalheAgendamento =
    signal<AgendamentoPublicoDetalheResponseDto | null>(null);
  readonly carregandoDetalheAgendamento = signal(false);
  readonly referenciasDetalhe = signal<ReferenciaAgendamentoVisual[]>([]);
  readonly carregandoReferenciasDetalhe = signal(false);
  readonly enviandoNovasReferencias = signal(false);
  readonly erroReferenciasDetalhe = signal<string | null>(null);
  readonly confirmandoCancelamento = signal(false);
  readonly cancelandoAgendamento = signal(false);
  readonly erroCancelamento = signal<string | null>(null);
  readonly agendamentos = this.paginaClienteService.agendamentos;
  readonly fusoHorarioAgendamentos =
    this.paginaClienteService.fusoHorarioAgendamentos;
  readonly proximoCursorAgendamentos =
    this.paginaClienteService.proximoCursorAgendamentos;
  readonly dataMinima = this.obterDataLocal(new Date());
  // "Meus agendamentos" abre por cima do agendamento em andamento, pelo aviso.
  readonly etapasAbertas = computed(() => {
    const agendando = !this.catalogoAberto()
      ? 0
      : this.agendamentoCriado()
        ? 1
        : 1 +
          Number(this.escolhendoHorario()) +
          Number(this.revisandoAgendamento());
    const consultando = this.meusAgendamentosAberto()
      ? 1 + Number(this.detalheAgendamento() !== null)
      : 0;

    return agendando + consultando;
  });

  readonly formulario = new FormGroup({
    nome: new FormControl('', { nonNullable: true }),
    whatsapp: new FormControl('', { nonNullable: true }),
    consentimento_privacidade: new FormControl(false, { nonNullable: true }),
  });

  constructor() {
    // As etapas trocam dentro da mesma página: sem isto a próxima abre já rolada.
    effect(() => {
      this.catalogoAberto();
      this.escolhendoHorario();
      this.revisandoAgendamento();
      this.agendamentoCriado();
      this.meusAgendamentosAberto();
      this.detalheAgendamento();
      void this.conteudo()?.scrollToTop(0);
    });
    effect(() => {
      const etapas = this.etapasAbertas();
      if (!this.visivel() || this.estado() !== 'pronto') return;
      untracked(() => this.historicoEtapas.sincronizar(etapas));
    });
    effect(() => {
      const pedido = this.historicoEtapas.voltarPara();
      if (pedido) untracked(() => this.voltarEtapas(pedido.profundidade));
    });
    addIcons({
      alertCircleOutline,
      arrowBackOutline,
      calendarOutline,
      checkmarkCircleOutline,
      locationOutline,
      logoWhatsapp,
    });
  }

  aoNavegarNoHistorico(): void {
    if (this.visivel()) this.historicoEtapas.aoNavegarNoHistorico();
  }

  private voltarEtapas(profundidade: number): void {
    while (this.etapasAbertas() > profundidade && this.desfazerEtapa());
    this.historicoEtapas.sincronizar(this.etapasAbertas());
  }

  private desfazerEtapa(): boolean {
    if (this.salvandoAgendamento() || this.cancelandoAgendamento()) {
      return false;
    }

    if (this.meusAgendamentosAberto()) {
      if (this.detalheAgendamento()) this.fecharDetalheAgendamento();
      else this.fecharMeusAgendamentos();
    } else if (this.agendamentoCriado()) this.fecharAgendamentoConfirmado();
    else if (this.revisandoAgendamento()) this.voltarAoHorario();
    else if (this.escolhendoHorario()) this.voltarAoCatalogo();
    else this.fecharCatalogo();

    return true;
  }

  ngOnInit(): void {
    void this.carregarSalao();
  }

  ionViewWillEnter(): void {
    if (this.estado() === 'pronto') this.atenderPedidoDeMeusAgendamentos();
  }

  ngOnDestroy(): void {
    this.versaoPagina++;
    this.limparReferenciasDetalhe();
  }

  recarregar(): void {
    void this.carregarSalao();
  }

  async identificar(): Promise<void> {
    const subdominio = this.obterSubdominio();
    const credencial = this.paginaClienteService.criarCredencial(subdominio);
    const resultado = identificarClientePublicaSchema.safeParse({
      ...this.formulario.getRawValue(),
      credencial,
    });

    if (!resultado.success) {
      const mensagem =
        resultado.error.issues[0]?.message ?? 'Revise os dados informados.';
      this.erroIdentificacao.set(null);
      aplicarErrosZodNoFormulario({
        formulario: this.formulario,
        issues: resultado.error.issues,
      });
      this.feedbackFormulario.avisarCamposInvalidos({
        container: this.elementRef.nativeElement,
        mensagem,
      });
      return;
    }

    this.identificando.set(true);
    this.erroIdentificacao.set(null);

    try {
      const resposta = await this.paginaClienteService.identificar(
        subdominio,
        resultado.data,
      );
      this.cliente.set(resposta.cliente);
      this.credencialCliente.set(credencial);
      this.exibirFormulario.set(false);
      void this.abrirCatalogo();
    } catch (error: unknown) {
      this.paginaClienteService.removerCredencial(subdominio);
      this.credencialCliente.set(null);
      const mensagemApi =
        error instanceof ApiError ? this.obterMensagemApi(error) : '';
      this.erroIdentificacao.set(
        mensagemApi ||
          'Não foi possível confirmar seus dados agora. Confira o WhatsApp informado e tente novamente.',
      );
    } finally {
      this.identificando.set(false);
    }
  }

  async sair(): Promise<void> {
    if (!(await this.confirmarSaida())) return;

    const subdominio = this.obterSubdominio();
    await this.paginaClienteService.revogarSessao(subdominio);
    this.checkout.removerContextosDoSalao(subdominio);
    this.credencialCliente.set(null);
    this.paginaClienteService.limparAgendamentos();
    this.cliente.set(null);
    this.formulario.reset();
    this.exibirFormulario.set(true);
  }

  private async confirmarSaida(): Promise<boolean> {
    const alerta = await this.alertController.create({
      header: 'Sair ou trocar de pessoa',
      message:
        'Seus agendamentos continuam marcados, mas você não vai mais conseguir vê-los por aqui.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Sair', role: 'confirm' },
      ],
    });

    await alerta.present();
    const { role } = await alerta.onDidDismiss();

    return role === 'confirm';
  }

  async abrirMeusAgendamentos(): Promise<void> {
    if (!this.cliente()) return;

    this.meusAgendamentosAberto.set(true);
    this.fecharDetalheAgendamento();
    await this.carregarAgendamentos();
  }

  async abrirAgendamentoDoAviso(id: string): Promise<void> {
    await this.abrirMeusAgendamentos();
    await this.abrirDetalheAgendamento(id);
  }

  fecharMeusAgendamentos(): void {
    this.meusAgendamentosAberto.set(false);
    this.fecharDetalheAgendamento();
  }

  async carregarAgendamentos(cursor?: string): Promise<void> {
    const subdominio = this.obterSubdominio();
    const credencial = this.paginaClienteService.obterCredencial(subdominio);

    if (!credencial) return;

    if (!cursor) {
      this.carregandoAgendamentos.set(true);
      this.erroAgendamentos.set(null);
    }

    try {
      await this.paginaClienteService.getAgendamentos(
        subdominio,
        credencial,
        cursor,
      );
    } catch {
      this.erroAgendamentos.set('Não foi possível carregar seus agendamentos.');
    } finally {
      this.carregandoAgendamentos.set(false);
    }
  }

  async carregarMaisAgendamentos(
    event: InfiniteScrollCustomEvent,
  ): Promise<void> {
    const cursor = this.proximoCursorAgendamentos();

    if (cursor) {
      await this.carregarAgendamentos(cursor);
    }

    await event.target.complete();
  }

  async abrirDetalheAgendamento(id: string): Promise<void> {
    const subdominio = this.obterSubdominio();
    const credencial = this.paginaClienteService.obterCredencial(subdominio);

    if (!credencial) return;

    this.carregandoDetalheAgendamento.set(true);
    this.erroAgendamentos.set(null);
    this.erroCancelamento.set(null);

    try {
      const detalhe = await this.paginaClienteService.getAgendamento(
        subdominio,
        id,
        credencial,
      );
      this.detalheAgendamento.set(detalhe);
      await this.carregarReferenciasDetalhe(id, credencial);
    } catch {
      this.erroAgendamentos.set('Não foi possível abrir este agendamento.');
    } finally {
      this.carregandoDetalheAgendamento.set(false);
    }
  }

  async escolherNovoHorario(): Promise<void> {
    this.fecharMeusAgendamentos();
    await this.abrirCatalogo();
  }

  fecharDetalheAgendamento(): void {
    this.limparReferenciasDetalhe();
    this.detalheAgendamento.set(null);
    this.confirmandoCancelamento.set(false);
    this.erroCancelamento.set(null);
  }

  async enviarNovasReferenciasDetalhe(arquivos: File[]): Promise<void> {
    const detalhe = this.detalheAgendamento();
    const subdominio = this.subdominio() || this.obterSubdominio();
    const credencial = this.paginaClienteService.obterCredencial(subdominio);
    if (!detalhe || !credencial || !arquivos.length) return;
    this.enviandoNovasReferencias.set(true);
    this.erroReferenciasDetalhe.set(null);
    try {
      const resultados = await Promise.allSettled(
        arquivos.map((arquivo) =>
          this.paginaClienteService.enviarReferencia({
            subdominio,
            agendamentoId: detalhe.id,
            credencial,
            arquivo,
          }),
        ),
      );
      const algumaFalhou = resultados.some((r) => r.status === 'rejected');
      if (!algumaFalhou) {
        this.checkout.registrarReferenciasPendentes({
          subdominio,
          id: detalhe.id,
          pendentes: false,
        });
      }
      await this.carregarReferenciasDetalhe(detalhe.id, credencial);
      if (algumaFalhou) {
        this.erroReferenciasDetalhe.set(
          'Algumas imagens não puderam ser enviadas. Tente novamente.',
        );
      }
    } catch {
      this.erroReferenciasDetalhe.set('Erro ao enviar imagens de referência.');
    } finally {
      this.enviandoNovasReferencias.set(false);
    }
  }

  private async carregarReferenciasDetalhe(
    agendamentoId: string,
    credencial: string,
  ): Promise<void> {
    this.carregandoReferenciasDetalhe.set(true);
    this.erroReferenciasDetalhe.set(null);

    try {
      const resposta = await this.paginaClienteService.listarReferencias({
        agendamentoId,
        credencial,
        subdominio: this.obterSubdominio(),
      });
      const referencias = await Promise.all(
        resposta.anexos.map(async ({ id }) => {
          const conteudo =
            await this.paginaClienteService.obterConteudoReferencia({
              agendamentoId,
              credencial,
              id,
              subdominio: this.obterSubdominio(),
            });

          return { id, url: URL.createObjectURL(conteudo) };
        }),
      );

      // A cliente pode ter aberto outro agendamento enquanto as fotos vinham.
      if (this.detalheAgendamento()?.id !== agendamentoId) {
        referencias.forEach(({ url }) => URL.revokeObjectURL(url));
        return;
      }

      this.limparReferenciasDetalhe();
      this.referenciasDetalhe.set(referencias);
    } catch {
      this.erroReferenciasDetalhe.set(
        'Não foi possível carregar as imagens de referência.',
      );
    } finally {
      this.carregandoReferenciasDetalhe.set(false);
    }
  }

  private limparReferenciasDetalhe(): void {
    this.referenciasDetalhe().forEach(({ url }) => URL.revokeObjectURL(url));
    this.referenciasDetalhe.set([]);
    this.erroReferenciasDetalhe.set(null);
  }

  solicitarCancelamento(): void {
    this.confirmandoCancelamento.set(true);
    this.erroCancelamento.set(null);
  }

  desistirCancelamento(): void {
    this.confirmandoCancelamento.set(false);
  }

  async cancelarAgendamento(): Promise<void> {
    const agendamento = this.detalheAgendamento();
    const subdominio = this.obterSubdominio();
    const credencial = this.paginaClienteService.obterCredencial(subdominio);

    if (!agendamento || !credencial) return;

    this.cancelandoAgendamento.set(true);
    this.erroCancelamento.set(null);

    try {
      const detalhe = await this.paginaClienteService.cancelarAgendamento(
        subdominio,
        agendamento.id,
        credencial,
      );
      this.detalheAgendamento.set(detalhe);
      this.confirmandoCancelamento.set(false);
      this.checkout.removerContexto({ subdominio, id: agendamento.id });
    } catch (error: unknown) {
      const mensagemApi =
        error instanceof ApiError ? this.obterMensagemApi(error) : '';
      if (error instanceof ApiError && error.status === 409) {
        this.erroCancelamento.set(
          mensagemApi ||
            'Este agendamento já foi cancelado ou concluído. Atualize a lista para ver o status atual.',
        );
      } else {
        this.erroCancelamento.set(
          mensagemApi ||
            'Não foi possível cancelar o agendamento agora. Tente novamente em instantes.',
        );
      }
    } finally {
      this.cancelandoAgendamento.set(false);
    }
  }

  async abrirCatalogo(): Promise<void> {
    if (!this.cliente()) return;

    this.catalogoAberto.set(true);

    // Com a página aberta, o salão pode ter mudado preço ou serviço: a lista
    // atual fica na tela enquanto a nova chega.
    const jaTemLista = this.procedimentos().length > 0;
    this.carregandoCatalogo.set(!jaTemLista);
    this.erroCatalogo.set(null);

    try {
      await this.paginaClienteService.getProcedimentos(this.obterSubdominio());
    } catch {
      if (!jaTemLista) {
        this.erroCatalogo.set('Não foi possível carregar os procedimentos.');
      }
    } finally {
      this.carregandoCatalogo.set(false);
    }
  }

  fecharCatalogo(): void {
    this.catalogoAberto.set(false);
  }

  selecionarProcedimento(procedimento: ProcedimentoPublicoResponseDto): void {
    this.procedimentoSelecionado.set(procedimento);
    this.versaoDiasDisponiveis++;
    this.versaoHorarios++;
    this.diasDisponiveis.set(null);
    this.dataSelecionada.set('');
    this.horaSelecionada.set(null);
    this.horarios.set([]);
    this.proximoMesComVaga.set(null);
    this.buscandoProximoMes.set(false);
    this.carregandoDias.set(false);
    this.carregandoHorarios.set(false);
  }

  abrirEscolhaHorario(): void {
    if (!this.procedimentoSelecionado()) return;
    this.escolhendoHorario.set(true);
    if (!this.mesDoCalendario()) {
      this.mesDoCalendario.set(extrairMesDaData(this.dataMinima));
    }
    void this.carregarDiasDisponiveis();
  }

  async carregarDiasDisponiveis(): Promise<void> {
    const procedimento = this.procedimentoSelecionado();
    const subdominio = this.subdominio() || this.obterSubdominio();
    const credencial = this.paginaClienteService.obterCredencial(subdominio);
    const mes = this.mesDoCalendario();

    if (!procedimento || !mes || !subdominio) return;

    const versao = ++this.versaoDiasDisponiveis;
    const versaoPagina = this.versaoPagina;
    const consultaAtual = () =>
      versao === this.versaoDiasDisponiveis &&
      versaoPagina === this.versaoPagina &&
      this.procedimentoSelecionado()?.id === procedimento.id &&
      this.mesDoCalendario() === mes;
    this.versaoHorarios++;
    this.dataSelecionada.set('');
    this.horaSelecionada.set(null);
    this.horarios.set([]);
    this.diasDisponiveis.set(null);
    this.carregandoHorarios.set(false);
    this.proximoMesComVaga.set(null);
    this.buscandoProximoMes.set(false);
    this.carregandoDias.set(true);
    this.erroHorarios.set(null);

    try {
      const resposta = await this.paginaClienteService.listarDiasDisponiveis(
        subdominio,
        {
          procedimento_id: procedimento.id,
          mes,
          ...(credencial ? { credencial } : {}),
        },
      );
      if (!consultaAtual()) return;
      this.diasDisponiveis.set(resposta.dias);
      this.proximoMesComVaga.set(null);

      if (resposta.dias.length > 0) {
        const dataAtual = this.dataSelecionada();
        if (!dataAtual || !resposta.dias.includes(dataAtual)) {
          void this.alterarData(resposta.dias[0]);
        }
      } else {
        this.dataSelecionada.set('');
        this.horaSelecionada.set(null);
        this.horarios.set([]);
        void this.buscarProximoMesComVaga({
          mesInicial: mes,
          procedimentoId: procedimento.id,
          subdominio,
          credencial,
          consultaAtual,
        });
      }
    } catch {
      if (!consultaAtual()) return;
      this.erroHorarios.set(
        'Não foi possível carregar os dias disponíveis deste mês.',
      );
    } finally {
      if (consultaAtual()) this.carregandoDias.set(false);
    }
  }

  recarregarHorarios(): void {
    const data = this.dataSelecionada();
    void (data ? this.alterarData(data) : this.carregarDiasDisponiveis());
  }

  mudarMesDoCalendario(mes: string): void {
    this.mesDoCalendario.set(mes);
    void this.carregarDiasDisponiveis();
  }

  voltarAoCatalogo(): void {
    this.escolhendoHorario.set(false);
    this.horaSelecionada.set(null);
  }

  async alterarData(data: string): Promise<void> {
    const procedimento = this.procedimentoSelecionado();
    const subdominio = this.subdominio() || this.obterSubdominio();
    const credencial = this.paginaClienteService.obterCredencial(subdominio);

    if (!procedimento || !subdominio) return;

    const versao = ++this.versaoHorarios;
    const versaoPagina = this.versaoPagina;
    const consultaAtual = () =>
      versao === this.versaoHorarios &&
      versaoPagina === this.versaoPagina &&
      this.procedimentoSelecionado()?.id === procedimento.id &&
      this.dataSelecionada() === data;
    this.dataSelecionada.set(data);
    this.horaSelecionada.set(null);
    this.horarios.set([]);
    this.carregandoHorarios.set(true);
    this.erroHorarios.set(null);

    try {
      const resposta = await this.paginaClienteService.listarHorariosLivres(
        subdominio,
        {
          procedimento_id: procedimento.id,
          data,
          ...(credencial ? { credencial } : {}),
        },
      );
      if (!consultaAtual()) return;
      this.horarios.set(resposta.horarios);
    } catch {
      if (!consultaAtual()) return;
      this.erroHorarios.set(
        'Não foi possível carregar os horários desta data.',
      );
    } finally {
      if (consultaAtual()) this.carregandoHorarios.set(false);
    }
  }

  selecionarHora(hora: string): void {
    this.horaSelecionada.set(hora);
  }

  revisarAgendamento(): void {
    if (!this.horaSelecionada()) return;
    this.revisandoAgendamento.set(true);
    this.erroAgendamento.set(null);
  }

  voltarAoHorario(): void {
    this.revisandoAgendamento.set(false);
    this.erroAgendamento.set(null);
  }

  async confirmarAgendamento(
    evento: ConfirmacaoAgendamentoEvento,
  ): Promise<void> {
    if (this.salvandoAgendamento() || this.agendamentoCriado()) return;
    const versao = this.versaoPagina;
    const subdominio = this.obterSubdominio();
    const procedimento = this.procedimentoSelecionado();
    const salao = this.salao();
    const hora = this.horaSelecionada();
    const credencial = this.paginaClienteService.obterCredencial(subdominio);

    if (!procedimento || !hora || !credencial || !this.dataSelecionada())
      return;

    this.salvandoAgendamento.set(true);
    this.erroAgendamento.set(null);

    try {
      const dados = {
        credencial,
        procedimento_id: procedimento.id,
        data: this.dataSelecionada(),
        hora_inicio: hora,
        confirmar_excecoes: false,
        ...(evento.opcaoPagamento === 'no_salao'
          ? { opcao_pagamento: 'no_salao' as const }
          : {}),
      };
      const regraPagamento = salao
        ? avaliarRegraPagamentoCliente({
            preco: procedimento.preco,
            valorSinal: procedimento.valor_sinal,
            pagamentoOnlineDisponivel: salao.pagamento_online_disponivel,
            modalidadeCobrancaOnline: salao.modalidade_cobranca_online,
            pagamentoOnlineObrigatorio: salao.pagamento_online_obrigatorio,
          })
        : { permiteOnline: false, exigeOnline: false, modalidadesAceitas: [] };
      const exigePagamento =
        evento.opcaoPagamento === 'online' && regraPagamento.permiteOnline;

      const agendamento = exigePagamento
        ? (
            await this.checkout.reservar({
              subdominio: subdominio,
              nomeProcedimento: procedimento.nome,
              clienteWhatsapp: this.cliente()?.whatsapp,
              dados,
            })
          ).reserva
        : await this.paginaClienteService.criarAgendamento(subdominio, dados);
      this.agendamentoCriadoId.set(agendamento.id);

      const referencias = evento.referencias;
      if (referencias.length > 0) {
        const resultados = await Promise.allSettled(
          referencias.map((arquivo) =>
            this.paginaClienteService.enviarReferencia({
              agendamentoId: agendamento.id,
              arquivo,
              credencial,
              subdominio: subdominio,
            }),
          ),
        );

        if (resultados.some((resultado) => resultado.status === 'rejected')) {
          if (exigePagamento)
            this.checkout.registrarReferenciasPendentes({
              subdominio,
              id: agendamento.id,
              pendentes: true,
            });
          this.erroAgendamento.set(
            'O agendamento foi criado, mas uma ou mais imagens não puderam ser enviadas.',
          );
        }
      }

      if (versao !== this.versaoPagina) return;
      if (exigePagamento) {
        await this.historicoEtapas.recolher();
        await this.router.navigate([
          '/s',
          subdominio,
          'checkout',
          agendamento.id,
        ]);
        this.fecharAgendamentoConfirmado();
        return;
      }
      this.agendamentoCriado.set(true);
    } catch (error) {
      const mensagemApi =
        error instanceof ApiError ? this.obterMensagemApi(error) : '';

      if (error instanceof ApiError && error.status === 409) {
        if (
          mensagemApi.includes('já possui este procedimento') ||
          mensagemApi.includes('já tem uma reserva') ||
          mensagemApi.includes('procedimento não está mais disponível')
        ) {
          this.erroAgendamento.set(mensagemApi);
          return;
        }

        if (
          mensagemApi.includes('pagamento') ||
          mensagemApi.includes('reserva')
        ) {
          this.erroAgendamento.set(mensagemApi);
          try {
            await this.paginaClienteService.getEntidade(subdominio);
          } catch {
            // Mantém o estado atual se não for possível recarregar o salão.
          }
          return;
        }

        this.revisandoAgendamento.set(false);
        await this.alterarData(this.dataSelecionada());
        this.erroHorarios.set(
          'Este horário acabou de ser ocupado. Escolha outro horário.',
        );
      } else {
        this.erroAgendamento.set(
          mensagemApi ||
            'Não foi possível confirmar o agendamento. Tente novamente.',
        );
      }
    } finally {
      this.salvandoAgendamento.set(false);
    }
  }

  fecharAgendamentoConfirmado(): void {
    this.agendamentoCriado.set(false);
    this.agendamentoCriadoId.set(null);
    this.erroCalendario.set(null);
    this.revisandoAgendamento.set(false);
    this.escolhendoHorario.set(false);
    this.catalogoAberto.set(false);
    this.procedimentoSelecionado.set(null);
    this.dataSelecionada.set('');
    this.horaSelecionada.set(null);
    this.horarios.set([]);
    this.mesDoCalendario.set('');
    this.diasDisponiveis.set([]);
    this.proximoMesComVaga.set(null);
  }

  private async buscarProximoMesComVaga({
    mesInicial,
    procedimentoId,
    subdominio,
    credencial,
    consultaAtual,
  }: {
    mesInicial: string;
    procedimentoId: string;
    subdominio: string;
    credencial: string | null;
    consultaAtual: () => boolean;
  }): Promise<void> {
    this.buscandoProximoMes.set(true);
    try {
      for (let i = 1; i <= 6; i++) {
        if (!consultaAtual()) return;
        const candidato = adicionarMesesNoMes({ mes: mesInicial, meses: i });
        const resposta = await this.paginaClienteService.listarDiasDisponiveis(
          subdominio,
          {
            procedimento_id: procedimentoId,
            mes: candidato,
            ...(credencial ? { credencial } : {}),
          },
        );
        if (!consultaAtual()) return;
        if (resposta.dias.length > 0) {
          this.proximoMesComVaga.set(candidato);
          return;
        }
      }
    } catch {
      // Falha silenciosa: atalho opcional quando busca de meses futuros falha
    } finally {
      if (consultaAtual()) {
        this.buscandoProximoMes.set(false);
      }
    }
  }

  async baixarCalendarioCriado(): Promise<void> {
    const agendamentoId = this.agendamentoCriadoId();
    const credencial = this.credencialCliente();

    if (!agendamentoId || !credencial || this.baixandoCalendario()) return;

    this.baixandoCalendario.set(true);
    this.erroCalendario.set(null);

    try {
      await this.calendarioService.baixarPublico({
        subdominio: this.subdominio(),
        credencial,
        agendamentoId,
      });
    } catch {
      this.erroCalendario.set(
        'Não foi possível baixar o evento de calendário.',
      );
    } finally {
      this.baixandoCalendario.set(false);
    }
  }

  private atenderPedidoDeMeusAgendamentos(): void {
    if (this.paginaClienteService.consumirPedidoDeMeusAgendamentos()) {
      void this.abrirMeusAgendamentos();
    }
  }

  private async carregarSalao(): Promise<void> {
    const subdominio = this.route.snapshot.paramMap.get('subdominio');

    if (!subdominio) {
      this.salaoInexistente.set(true);
      this.estado.set('erro');
      return;
    }

    this.subdominio.set(subdominio);
    this.paginaClienteService.salvarRotaPwa(subdominio);

    this.estado.set('carregando');

    try {
      await this.paginaClienteService.getEntidade(subdominio);
      const credencial = this.paginaClienteService.obterCredencial(subdominio);
      this.credencialCliente.set(credencial);

      if (credencial) {
        const sessao = await this.paginaClienteService.consultarSessao(
          subdominio,
          credencial,
        );
        this.cliente.set(sessao.cliente);
      }

      this.exibirFormulario.set(!this.cliente());
      this.estado.set('pronto');
      this.atenderPedidoDeMeusAgendamentos();
    } catch (error: unknown) {
      this.credencialCliente.set(null);
      this.salaoInexistente.set(
        error instanceof ApiError && error.status === 404,
      );
      this.estado.set('erro');
    }
  }

  private obterSubdominio(): string {
    return this.route.snapshot.paramMap.get('subdominio') ?? '';
  }

  private obterDataLocal(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  private obterMensagemApi(error: ApiError): string {
    if (typeof error.body !== 'object' || error.body === null) return '';

    const mensagens = (error.body as { messages?: unknown }).messages;
    return Array.isArray(mensagens) && typeof mensagens[0] === 'string'
      ? mensagens[0]
      : '';
  }
}
