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
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  type AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  type ValidationErrors,
} from '@angular/forms';
import type {
  ConfiguracaoSalaoResponseDto,
  FormaPagamentoOffline,
  FusoHorarioBrasil,
  ModalidadeCobrancaOnline,
  PagamentosSalaoResponseDto,
  SalaoResponseDto,
  TipoChavePix,
} from '@fluy/schema';
import {
  atualizarConfiguracaoSalaoSchema,
  atualizarPagamentosSalaoSchema,
  atualizarRecebimentoPixSchema,
  criarSalaoSchema,
  TIPO_CHAVE_PIX,
  validarChavePixPorTipo,
} from '@fluy/schema';
import {
  AlertController,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonLabel,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTextarea,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  informationCircleOutline,
  linkOutline,
  optionsOutline,
  qrCodeOutline,
  storefrontOutline,
  walletOutline,
} from 'ionicons/icons';
import type { AbaConfiguracao } from '@app/features/salao/configuracao/contracts';
import { ApiError } from '@app/core/errors/api-error';
import type { PodeDesativarPagina } from '@app/core/guards/alteracoes-nao-salvas.guard';
import {
  EXEMPLOS_TIPO_CHAVE_PIX,
  OPCOES_FORMA_PAGAMENTO_OFFLINE,
  OPCOES_MODALIDADE_COBRANCA_ONLINE,
  PLACEHOLDERS_TIPO_CHAVE_PIX,
  ROTULOS_TIPO_CHAVE_PIX,
  ABAS_CONFIGURACAO,
} from '@app/features/salao/configuracao/configuracao-data';
import {
  formatarChavePixParaInput,
  mascararChavePix,
  zodNumeroValidator,
  resolverAbaConfiguracao,
} from '@app/features/salao/configuracao/configuracao-utils';
import { ConfiguracaoService } from '@app/features/salao/configuracao/services/configuracao.service';
import { CampoWhatsappComponent } from '@app/shared/components/campo-whatsapp/campo-whatsapp.component';
import { DadosSalaoFormComponent } from '@app/shared/components/dados-salao-form/dados-salao-form.component';
import { FieldErrorComponent } from '@app/shared/components/field-error/field-error.component';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { LinkPublicoComponent } from '@app/shared/components/link-publico/link-publico.component';
import { CepService } from '@app/shared/services/cep.service';
import { ToastService } from '@app/shared/services/toast.service';
import { validationError } from '@app/shared/utils/validation-error';
import { aplicarErrosZodNoFormulario } from '@app/shared/utils/zod-form-errors';
import { zodValidator } from '@app/shared/utils/zod-validator';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';
import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import { RetornoService } from '@app/shared/services/retorno.service';

@Component({
  selector: 'app-configuracao',
  templateUrl: './configuracao.page.html',
  styleUrls: ['./configuracao.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CampoWhatsappComponent,
    DadosSalaoFormComponent,
    FieldErrorComponent,
    HeaderComponent,
    LinkPublicoComponent,
    NavegacaoPainelComponent,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonLabel,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    IonTextarea,
    ReactiveFormsModule,
  ],
})
export class ConfiguracaoPage implements OnInit, PodeDesativarPagina {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly feedbackFormulario = inject(FeedbackFormularioService);
  private readonly retornoService = inject(RetornoService);
  private readonly configuracaoService = inject(ConfiguracaoService);
  private readonly cepService = inject(CepService);
  private readonly alertController = inject(AlertController);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly conteudo = viewChild(IonContent);
  private readonly parametros = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  readonly abas = ABAS_CONFIGURACAO;
  readonly abaAtiva = computed(() =>
    resolverAbaConfiguracao({
      aba: this.parametros().get('aba'),
      secao: this.parametros().get('secao'),
    }),
  );
  readonly voltarPara = signal('/painel/agenda');
  readonly carregando = signal(true);
  readonly salvando = signal(false);
  readonly erroCarregamento = signal<string | null>(null);
  readonly erroFormulario = signal<string | null>(null);
  readonly salao = signal<SalaoResponseDto | null>(null);
  readonly carregandoLinkPublico = signal(true);
  readonly erroLinkPublico = signal<string | null>(null);
  readonly salvandoDadosSalao = signal(false);
  readonly buscandoCep = signal(false);
  private consultaCep = 0;
  readonly erroCep = signal<string | null>(null);
  readonly erroDadosSalao = signal<string | null>(null);

  readonly formularioDadosSalao = new FormGroup(
    {
      nome: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.nome),
      }),
      contato_whatsapp: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.contato_whatsapp),
      }),
      cep: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.cep),
      }),
      logradouro: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.logradouro),
      }),
      numero: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.numero),
      }),
      complemento: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.complemento),
      }),
      bairro: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.bairro),
      }),
      cidade: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.cidade),
      }),
      uf: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.uf),
      }),
      fuso_horario: new FormControl<FusoHorarioBrasil>('America/Sao_Paulo', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.fuso_horario),
      }),
      subdominio: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.subdominio),
      }),
    },
    {
      validators: zodValidator(criarSalaoSchema),
    },
  );

  readonly linkPublico = computed(() => {
    const subdominio = this.salao()?.subdominio;

    if (!subdominio) {
      return '';
    }

    return new URL(
      `/s/${encodeURIComponent(subdominio)}`,
      window.location.origin,
    ).toString();
  });

  readonly formulario = new FormGroup({
    granularidade_min: new FormControl<number | null>(null, {
      validators: zodNumeroValidator(
        atualizarConfiguracaoSalaoSchema.shape.granularidade_min.unwrap(),
      ),
    }),
    prazo_reserva_min: new FormControl<number | null>(null, {
      validators: zodNumeroValidator(
        atualizarConfiguracaoSalaoSchema.shape.prazo_reserva_min.unwrap(),
      ),
    }),
    tolerancia_atraso_min: new FormControl<number | null>(null, {
      validators: zodNumeroValidator(
        atualizarConfiguracaoSalaoSchema.shape.tolerancia_atraso_min.unwrap(),
      ),
    }),
    antecedencia_min_horas: new FormControl<number | null>(null, {
      validators: zodNumeroValidator(
        atualizarConfiguracaoSalaoSchema.shape.antecedencia_min_horas.unwrap(),
      ),
    }),
    antecedencia_max_dias: new FormControl<number | null>(null, {
      validators: zodNumeroValidator(
        atualizarConfiguracaoSalaoSchema.shape.antecedencia_max_dias.unwrap(),
      ),
    }),
    mensagem_confirmacao: new FormControl('', { nonNullable: true }),
    politica_atraso: new FormControl('', { nonNullable: true }),
  });

  readonly tiposChave = TIPO_CHAVE_PIX;
  readonly rotulosTipoChave = ROTULOS_TIPO_CHAVE_PIX;
  readonly placeholdersTipoChave = PLACEHOLDERS_TIPO_CHAVE_PIX;
  readonly exemplosTipoChave = EXEMPLOS_TIPO_CHAVE_PIX;
  readonly opcoesModalidadeOnline = OPCOES_MODALIDADE_COBRANCA_ONLINE;
  readonly opcoesFormaOffline = OPCOES_FORMA_PAGAMENTO_OFFLINE;

  readonly tipoChaveAtual = signal<TipoChavePix>('email');
  readonly carregandoRecebimento = signal(true);
  readonly salvandoRecebimento = signal(false);
  readonly erroRecebimento = signal<string | null>(null);
  readonly recebimentoCarregado = signal(false);
  readonly salvandoAba = computed(
    () =>
      this.salvandoRecebimento() ||
      this.salvandoDadosSalao() ||
      this.salvando(),
  );
  readonly pagamentosSalvo = signal<PagamentosSalaoResponseDto | null>(null);
  readonly editandoPix = signal(false);
  readonly provedorPagamentoAtivo = signal(true);

  readonly receberPeloSite = signal(false);
  readonly modalidadeCobrancaOnline = signal<ModalidadeCobrancaOnline>('sinal');
  readonly pagamentoOnlineObrigatorio = signal(true);
  readonly formaPagamentoOffline = signal<FormaPagamentoOffline>('no_salao');
  // Compara com o que está salvo: voltar à escolha original não é alteração.
  readonly regrasPagamentoAlteradas = computed(() => {
    const salvo = this.pagamentosSalvo();
    return (
      !!salvo &&
      (salvo.receber_pelo_site !== this.receberPeloSite() ||
        salvo.modalidade_cobranca_online !== this.modalidadeCobrancaOnline() ||
        salvo.pagamento_online_obrigatorio !==
          this.pagamentoOnlineObrigatorio() ||
        salvo.forma_pagamento_offline !== this.formaPagamentoOffline())
    );
  });
  private jaVisitada = false;

  readonly resumoPixCadastrado = computed(() => {
    const salvo = this.pagamentosSalvo()?.pix;
    if (!salvo) {
      return null;
    }

    const rotulo = this.rotulosTipoChave[salvo.tipo_chave];
    const mascarada = mascararChavePix({
      tipo_chave: salvo.tipo_chave,
      chave: salvo.chave,
    });
    return `${rotulo} ${mascarada} · ${salvo.nome_recebedor}`;
  });

  readonly previaClienteTexto = computed(() => {
    const textoOffline =
      this.formaPagamentoOffline() === 'whatsapp'
        ? 'Combine o pagamento pelo WhatsApp'
        : this.formaPagamentoOffline() === 'ambos'
          ? 'Pague no salão ou combine pelo WhatsApp'
          : 'Pague diretamente no salão no dia do atendimento';

    if (!this.receberPeloSite() || !this.provedorPagamentoAtivo()) {
      return textoOffline;
    }

    const modalidade = this.modalidadeCobrancaOnline();
    const obrigatorio = this.pagamentoOnlineObrigatorio();
    const acaoOnline =
      modalidade === 'sinal'
        ? 'Pagar sinal via Pix'
        : modalidade === 'total'
          ? 'Pagar valor total via Pix'
          : 'Pagar sinal ou valor total via Pix';

    if (obrigatorio) {
      return `${acaoOnline} para confirmar`;
    }

    return `${acaoOnline} ou ${textoOffline.charAt(0).toLowerCase()}${textoOffline.slice(1)}`;
  });

  readonly formularioRecebimento = new FormGroup(
    {
      tipo_chave: new FormControl<TipoChavePix>('email', {
        nonNullable: true,
        validators: zodValidator(
          atualizarRecebimentoPixSchema.shape.tipo_chave,
        ),
      }),
      chave: new FormControl('', {
        nonNullable: true,
        validators: (control) => this.validarChaveRecebimento(control),
      }),
      nome_recebedor: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(
          atualizarRecebimentoPixSchema.shape.nome_recebedor,
        ),
      }),
    },
    { validators: zodValidator(atualizarRecebimentoPixSchema) },
  );

  constructor() {
    addIcons({
      informationCircleOutline,
      linkOutline,
      optionsOutline,
      qrCodeOutline,
      storefrontOutline,
      walletOutline,
    });

    this.formularioRecebimento.controls.tipo_chave.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((tipo) => {
        if (this.tipoChaveAtual() === tipo) {
          return;
        }

        this.tipoChaveAtual.set(tipo);
        const controleChave = this.formularioRecebimento.controls.chave;
        controleChave.setValue('', { emitEvent: false });
        controleChave.markAsUntouched();
        controleChave.updateValueAndValidity();
        this.formularioRecebimento.updateValueAndValidity();
      });
  }

  ngOnInit(): void {
    this.carregarTudo();
  }

  ionViewWillEnter(): void {
    this.voltarPara.set(
      this.retornoService.obterDestino() ?? '/painel/agenda',
    );

    // O Ionic mantém a página viva ao trocar de seção: sem recarregar, ela
    // voltaria com edições descartadas ou dados alterados em outra tela.
    if (this.jaVisitada && !this.temAlteracoesNaoSalvas()) {
      this.carregarTudo();
    }
    this.jaVisitada = true;
  }

  private carregarTudo(): void {
    void this.carregarRecebimento();
    void this.carregarConfiguracao();
    void this.carregarLinkPublico();
  }

  async abrirAba(aba: AbaConfiguracao): Promise<void> {
    if (aba === this.abaAtiva()) {
      return;
    }

    await this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { aba, secao: null },
      queryParamsHandling: 'merge',
    });
    await this.conteudo()?.scrollToTop();
  }

  abaAlterada(aba: AbaConfiguracao): boolean {
    switch (aba) {
      case 'recebimento':
        return this.formularioRecebimento.dirty || this.regrasPagamentoAlteradas();
      case 'dados':
        return this.formularioDadosSalao.dirty;
      case 'regras':
        return this.formulario.dirty;
      case 'pagina':
        return false;
    }
  }

  private avisarCamposInvalidos(mensagem?: string): void {
    this.feedbackFormulario.avisarCamposInvalidos({
      container: this.elementRef.nativeElement,
      mensagem,
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  aoFecharAba(event: BeforeUnloadEvent): void {
    if (this.temAlteracoesNaoSalvas()) {
      event.preventDefault();
    }
  }

  temAlteracoesNaoSalvas(): boolean {
    return this.abas.some(({ valor }) => this.abaAlterada(valor));
  }

  definirReceberPeloSite(ativo: boolean): void {
    if (this.receberPeloSite() === ativo) return;
    this.receberPeloSite.set(ativo);
    this.erroRecebimento.set(null);
    if (ativo && !this.pagamentosSalvo()?.pix) {
      this.editandoPix.set(true);
    }
  }

  definirModalidadeCobranca(modalidade: ModalidadeCobrancaOnline): void {
    this.modalidadeCobrancaOnline.set(modalidade);
  }

  definirPagamentoObrigatorio(obrigatorio: boolean): void {
    this.pagamentoOnlineObrigatorio.set(obrigatorio);
  }

  definirFormaOffline(forma: FormaPagamentoOffline): void {
    this.formaPagamentoOffline.set(forma);
  }

  iniciarEdicaoPix(): void {
    this.editandoPix.set(true);
    this.erroRecebimento.set(null);
  }

  cancelarEdicaoPix(): void {
    const salvo = this.pagamentosSalvo()?.pix;
    if (salvo) {
      this.preencherFormularioPix(salvo);
      this.editandoPix.set(false);
    }
    this.erroRecebimento.set(null);
  }

  async podeSair(): Promise<boolean> {
    if (!this.temAlteracoesNaoSalvas()) {
      return true;
    }

    if (
      !(await this.confirmarDescarte(
        'Você fez alterações que ainda não foram salvas. Deseja sair mesmo assim?',
      ))
    ) {
      return false;
    }

    this.formularioDadosSalao.markAsPristine();
    this.formulario.markAsPristine();
    this.restaurarPagamentos();
    return true;
  }

  mostrarSalvar(aba: AbaConfiguracao): boolean {
    if (this.abaAlterada(aba)) {
      return true;
    }

    // Na primeira vez a opção já vem marcada, mas só vale depois de salva.
    const pagamentos = this.pagamentosSalvo();
    return (
      aba === 'recebimento' &&
      this.recebimentoCarregado() &&
      !!pagamentos &&
      !pagamentos.pagamento_configurado_em
    );
  }

  salvarAba(aba: AbaConfiguracao): void {
    if (aba === 'recebimento') void this.salvarRecebimento();
    if (aba === 'dados') void this.salvarDadosSalao();
    if (aba === 'regras') void this.salvarConfiguracao();
  }

  async descartarAba(aba: AbaConfiguracao): Promise<void> {
    const confirmado = await this.confirmarDescarte(
      'Deseja descartar as alterações que ainda não foram salvas?',
    );
    if (!confirmado) {
      return;
    }

    if (aba === 'recebimento') {
      this.erroRecebimento.set(null);
      this.restaurarPagamentos();
    }
    const salao = this.salao();
    if (aba === 'dados' && salao) {
      this.erroDadosSalao.set(null);
      this.preencherDadosSalao(salao);
    }
    if (aba === 'regras') {
      this.erroFormulario.set(null);
      await this.carregarConfiguracao();
    }
  }

  private restaurarPagamentos(): void {
    const salvo = this.pagamentosSalvo();
    if (salvo) {
      this.aplicarPagamentosSalvos(salvo);
    }
  }

  private async confirmarDescarte(mensagem: string): Promise<boolean> {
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

  aoDigitarChavePix(event: CustomEvent<{ value?: string | null }>): void {
    const tipo = this.tipoChaveAtual();
    const valorBruto = event.detail.value ?? '';

    if (tipo !== 'cpf' && tipo !== 'cnpj') {
      return;
    }

    const formatado = formatarChavePixParaInput({
      tipo_chave: tipo,
      chave: valorBruto,
    });

    if (valorBruto !== formatado && event.target) {
      (event.target as HTMLIonInputElement).value = formatado;
    }

    this.formularioRecebimento.controls.chave.setValue(formatado);
    this.formularioRecebimento.controls.chave.markAsDirty();
  }

  inputModeChavePix(): string {
    const tipo = this.tipoChaveAtual();
    if (tipo === 'cpf' || tipo === 'cnpj') return 'numeric';
    if (tipo === 'email') return 'email';
    return 'text';
  }

  maxLengthChavePix(): number {
    const tipo = this.tipoChaveAtual();
    if (tipo === 'cpf') return 14;
    if (tipo === 'cnpj') return 18;
    if (tipo === 'aleatoria') return 36;
    return 200;
  }

  async carregarRecebimento(): Promise<void> {
    this.carregandoRecebimento.set(true);
    this.erroRecebimento.set(null);
    this.recebimentoCarregado.set(false);
    try {
      const dados = await this.configuracaoService.getPagamentos();
      this.aplicarPagamentosSalvos(dados);

      const ativarPix =
        this.route.snapshot.queryParamMap.get('ativarPix') === 'true';
      if (ativarPix) {
        this.receberPeloSite.set(true);
        if (!dados.pix) {
          this.editandoPix.set(true);
        }
        // Sem limpar, recarregar a página depois de salvar outra escolha
        // religaria o Pix na tela.
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { ativarPix: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }

      this.recebimentoCarregado.set(true);
    } catch (erro) {
      this.erroRecebimento.set(
        erro instanceof ApiError
          ? erro.message
          : 'Não foi possível carregar as configurações de pagamento.',
      );
    } finally {
      this.carregandoRecebimento.set(false);
    }
  }

  async salvarRecebimento(): Promise<void> {
    if (this.salvandoRecebimento() || !this.recebimentoCarregado()) return;
    this.erroRecebimento.set(null);

    const querOnline = this.receberPeloSite();
    const temPixSalvo = Boolean(this.pagamentosSalvo()?.pix);
    const deveEnviarPix = querOnline && (this.editandoPix() || !temPixSalvo);

    let pixValidado:
      | NonNullable<
          ReturnType<typeof atualizarRecebimentoPixSchema.safeParse>['data']
        >
      | undefined;

    if (deveEnviarPix) {
      this.formularioRecebimento.markAllAsTouched();
      this.formularioRecebimento.updateValueAndValidity();
      const resultadoPix = atualizarRecebimentoPixSchema.safeParse(
        this.formularioRecebimento.getRawValue(),
      );
      if (!resultadoPix.success) {
        aplicarErrosZodNoFormulario({
          formulario: this.formularioRecebimento,
          issues: resultadoPix.error.issues,
        });
        const mensagem =
          'Cadastre uma chave Pix válida para ativar pagamentos pelo site.';
        this.erroRecebimento.set(mensagem);
        this.avisarCamposInvalidos(mensagem);
        return;
      }
      pixValidado = resultadoPix.data;
    }

    const payload = {
      receber_pelo_site: querOnline,
      modalidade_cobranca_online: this.modalidadeCobrancaOnline(),
      pagamento_online_obrigatorio: this.pagamentoOnlineObrigatorio(),
      forma_pagamento_offline: this.formaPagamentoOffline(),
      ...(pixValidado ? { pix: pixValidado } : {}),
    };

    const resultado = atualizarPagamentosSalaoSchema.safeParse(payload);
    if (!resultado.success) {
      this.erroRecebimento.set('Revise as configurações de pagamento.');
      this.avisarCamposInvalidos('Revise as configurações de pagamento.');
      return;
    }

    this.salvandoRecebimento.set(true);
    try {
      const atualizado = await this.configuracaoService.updatePagamentos(
        resultado.data,
      );
      this.aplicarPagamentosSalvos(atualizado);
      void this.toastService.sucesso('Pagamentos salvos').catch(() => {});
      await this.retornoService.voltarParaOrigem();
    } catch (erro) {
      const mensagem =
        erro instanceof ApiError
          ? erro.message
          : 'Não foi possível salvar as configurações de pagamento.';
      this.erroRecebimento.set(mensagem);
      void this.toastService.erro(mensagem).catch(() => {});
    } finally {
      this.salvandoRecebimento.set(false);
    }
  }

  private aplicarPagamentosSalvos(dados: PagamentosSalaoResponseDto): void {
    this.pagamentosSalvo.set(dados);
    this.provedorPagamentoAtivo.set(dados.provedor_pagamento_ativo);
    this.receberPeloSite.set(dados.receber_pelo_site);
    this.modalidadeCobrancaOnline.set(dados.modalidade_cobranca_online);
    this.pagamentoOnlineObrigatorio.set(dados.pagamento_online_obrigatorio);
    this.formaPagamentoOffline.set(dados.forma_pagamento_offline);

    if (dados.pix) {
      this.preencherFormularioPix(dados.pix);
      this.editandoPix.set(false);
    } else {
      this.formularioRecebimento.reset(
        { tipo_chave: 'email', chave: '', nome_recebedor: '' },
        { emitEvent: false },
      );
      this.formularioRecebimento.markAsPristine();
      this.tipoChaveAtual.set('email');
      this.editandoPix.set(true);
    }
  }

  private preencherFormularioPix(
    pix: NonNullable<PagamentosSalaoResponseDto['pix']>,
  ): void {
    this.tipoChaveAtual.set(pix.tipo_chave);
    this.formularioRecebimento.reset(
      {
        tipo_chave: pix.tipo_chave,
        chave: formatarChavePixParaInput({
          tipo_chave: pix.tipo_chave,
          chave: pix.chave,
        }),
        nome_recebedor: pix.nome_recebedor,
      },
      { emitEvent: false },
    );
    this.formularioRecebimento.markAsPristine();
  }

  async salvarConfiguracao(): Promise<void> {
    if (this.salvando() || this.carregando()) {
      return;
    }

    this.formulario.markAllAsTouched();
    this.formulario.updateValueAndValidity();
    this.erroFormulario.set(null);

    // O mesmo schema usado pela API valida o objeto completo antes do PUT.
    const resultado = atualizarConfiguracaoSalaoSchema.safeParse(
      this.dadosFormulario(),
    );

    if (!resultado.success) {
      aplicarErrosZodNoFormulario({
        formulario: this.formulario,
        issues: resultado.error.issues,
      });
      this.erroFormulario.set('Revise os campos destacados.');
      this.avisarCamposInvalidos();
      return;
    }

    // Esta regra depende da combinacao de dois campos e complementa o schema.
    const antecedenciaMin = resultado.data.antecedencia_min_horas;
    const antecedenciaMax = resultado.data.antecedencia_max_dias;
    if (
      antecedenciaMin !== undefined &&
      antecedenciaMax !== undefined &&
      antecedenciaMin > antecedenciaMax * 24
    ) {
      const mensagem =
        'A antecedência mínima não pode ser maior que a antecedência máxima.';
      aplicarErrosZodNoFormulario({
        formulario: this.formulario,
        issues: [{ path: ['antecedencia_min_horas'], message: mensagem }],
      });
      this.erroFormulario.set(mensagem);
      this.avisarCamposInvalidos(mensagem);
      return;
    }

    this.salvando.set(true);

    try {
      const configuracaoAtualizada =
        await this.configuracaoService.updateEntidade(resultado.data);

      this.preencherFormulario(configuracaoAtualizada);
      void this.toastService.sucesso('Configurações salvas').catch(() => {});
      await this.retornoService.voltarParaOrigem();
    } catch (error) {
      const mensagem =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível salvar as configurações.';
      this.erroFormulario.set(mensagem);
      void this.toastService.erro(mensagem).catch(() => {});
    } finally {
      this.salvando.set(false);
    }
  }

  private validarChaveRecebimento(
    control: AbstractControl,
  ): ValidationErrors | null {
    const tipoChave =
      this.formularioRecebimento?.controls.tipo_chave.value ??
      this.tipoChaveAtual();
    const erro = validarChavePixPorTipo({
      tipo_chave: tipoChave,
      chave: String(control.value ?? ''),
    });

    return erro ? validationError(erro) : null;
  }

  async carregarConfiguracao(): Promise<void> {
    this.carregando.set(true);
    this.erroCarregamento.set(null);

    try {
      const configuracao = await this.configuracaoService.getEntidade();
      this.preencherFormulario(configuracao);
    } catch (error) {
      this.erroCarregamento.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível carregar as configurações.',
      );
    } finally {
      this.carregando.set(false);
    }
  }

  async carregarLinkPublico(): Promise<void> {
    this.carregandoLinkPublico.set(true);
    this.erroLinkPublico.set(null);

    try {
      const salao = await this.configuracaoService.getSalaoAtual();
      this.salao.set(salao);
      this.preencherDadosSalao(salao);
    } catch (error) {
      this.erroLinkPublico.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível carregar os dados do salão.',
      );
    } finally {
      this.carregandoLinkPublico.set(false);
    }
  }

  async buscarCep(cep: string): Promise<void> {
    const consulta = ++this.consultaCep;
    this.buscandoCep.set(true);
    this.erroCep.set(null);

    try {
      const resultado = await this.cepService.buscarPorCep(cep);

      if (this.formularioDadosSalao.controls.cep.value !== cep) {
        return;
      }

      if (resultado.status === 'nao_encontrado') {
        this.erroCep.set(
          'CEP não encontrado. Preencha os campos de endereço manualmente.',
        );
        return;
      }

      if (resultado.status === 'erro') {
        this.erroCep.set(
          'Não foi possível consultar o CEP agora. Preencha os campos manualmente.',
        );
        return;
      }

      this.formularioDadosSalao.patchValue({
        logradouro: resultado.endereco.logradouro,
        bairro: resultado.endereco.bairro,
        cidade: resultado.endereco.cidade,
        uf: resultado.endereco.uf,
      });
    } catch {
      this.erroCep.set(
        'Não foi possível consultar o CEP agora. Preencha os campos manualmente.',
      );
    } finally {
      if (consulta === this.consultaCep) {
        this.buscandoCep.set(false);
      }
    }
  }

  async salvarDadosSalao(): Promise<void> {
    if (this.salvandoDadosSalao() || !this.salao()) {
      return;
    }

    this.erroDadosSalao.set(null);
    this.formularioDadosSalao.markAllAsTouched();
    this.formularioDadosSalao.updateValueAndValidity();

    const bruto = this.formularioDadosSalao.getRawValue();
    const resultado = criarSalaoSchema.safeParse({
      ...bruto,
      complemento: bruto.complemento.trim() || null,
    });

    if (!resultado.success) {
      aplicarErrosZodNoFormulario({
        formulario: this.formularioDadosSalao,
        issues: resultado.error.issues,
      });
      this.erroDadosSalao.set('Revise os campos destacados.');
      this.avisarCamposInvalidos();
      return;
    }

    const salaoAtual = this.salao()!;
    const alterouSubdominio = resultado.data.subdominio !== salaoAtual.subdominio;
    const alterouFuso = resultado.data.fuso_horario !== salaoAtual.fuso_horario;

    if (alterouSubdominio || alterouFuso) {
      const confirmado = await this.confirmarAlteracaoCritica({
        alterouSubdominio,
        alterouFuso,
      });

      if (!confirmado) {
        return;
      }
    }

    this.salvandoDadosSalao.set(true);

    try {
      const atualizado = await this.configuracaoService.updateSalaoAtual(
        resultado.data,
      );
      this.salao.set(atualizado);
      this.preencherDadosSalao(atualizado);
      void this.toastService.sucesso('Dados do salão salvos').catch(() => {});
      await this.retornoService.voltarParaOrigem();
    } catch (error) {
      const mensagem =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível salvar os dados do salão.';
      this.erroDadosSalao.set(mensagem);
      void this.toastService.erro(mensagem).catch(() => {});
    } finally {
      this.salvandoDadosSalao.set(false);
    }
  }

  private async confirmarAlteracaoCritica({
    alterouSubdominio,
    alterouFuso,
  }: {
    alterouSubdominio: boolean;
    alterouFuso: boolean;
  }): Promise<boolean> {
    const mensagens: string[] = [];

    if (alterouSubdominio) {
      mensagens.push(
        'Ao mudar o link do seu salão, o link antigo deixa de funcionar imediatamente.',
      );
    }

    if (alterouFuso) {
      mensagens.push(
        'Ao mudar o horário da sua cidade, os horários já configurados passam a ser interpretados no novo fuso.',
      );
    }

    const alerta = await this.alertController.create({
      header: 'Confirmar alteração',
      message: mensagens.join(' '),
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Confirmar', role: 'confirm' },
      ],
    });

    await alerta.present();
    const { role } = await alerta.onDidDismiss();
    return role === 'confirm';
  }

  private preencherDadosSalao(salao: SalaoResponseDto): void {
    this.formularioDadosSalao.reset({
      nome: salao.nome,
      contato_whatsapp: salao.contato_whatsapp,
      cep: salao.cep ?? '',
      logradouro: salao.logradouro ?? salao.endereco ?? '',
      numero: salao.numero ?? '',
      complemento: salao.complemento ?? '',
      bairro: salao.bairro ?? '',
      cidade: salao.cidade ?? '',
      uf: salao.uf ?? '',
      fuso_horario: salao.fuso_horario,
      subdominio: salao.subdominio,
    });
    this.formularioDadosSalao.markAsPristine();
  }

  private preencherFormulario(
    configuracao: ConfiguracaoSalaoResponseDto,
  ): void {
    // Campos opcionais chegam como null da API, mas o textarea trabalha com string.
    this.formulario.reset({
      ...configuracao,
      mensagem_confirmacao: configuracao.mensagem_confirmacao ?? '',
      politica_atraso: configuracao.politica_atraso ?? '',
    });
    this.formulario.markAsPristine();
  }

  private dadosFormulario(): unknown {
    const dados = this.formulario.getRawValue();
    const converterNumero = (valor: number | string | null): number | null => {
      if (valor === '' || valor === null || valor === undefined) {
        return null;
      }
      return typeof valor === 'number' ? valor : Number(valor);
    };

    return {
      granularidade_min: converterNumero(dados.granularidade_min),
      prazo_reserva_min: converterNumero(dados.prazo_reserva_min),
      tolerancia_atraso_min: converterNumero(dados.tolerancia_atraso_min),
      antecedencia_min_horas: converterNumero(dados.antecedencia_min_horas),
      antecedencia_max_dias: converterNumero(dados.antecedencia_max_dias),
      // Textos vazios viram null para representar ausencia no contrato HTTP.
      mensagem_confirmacao: dados.mensagem_confirmacao.trim() || null,
      politica_atraso: dados.politica_atraso.trim() || null,
    };
  }
}
