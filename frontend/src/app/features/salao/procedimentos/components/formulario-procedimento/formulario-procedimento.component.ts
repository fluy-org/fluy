import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CampoMoedaComponent } from '@app/shared/components/campo-moeda/campo-moeda.component';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { formatarValor } from '@app/shared/utils/formatacao';
import { reduzirImagemGrande } from '@app/shared/utils/imagem';
import type {
  CriarProcedimentoDto,
  ProcedimentoResponseDto,
  TipoSinal,
} from '@fluy/schema';
import { criarProcedimentoSchema } from '@fluy/schema';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonLabel,
  IonList,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonText,
  IonTextarea,
  IonToggle,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { imageOutline } from 'ionicons/icons';
import { startWith } from 'rxjs';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';

const TAMANHO_MAXIMO_IMAGEM_BYTES = 5 * 1024 * 1024;
const TIPOS_IMAGEM_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'];
const HORAS_PADRAO = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const MINUTOS_PADRAO = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

@Component({
  selector: 'app-formulario-procedimento',
  templateUrl: './formulario-procedimento.component.html',
  styleUrls: ['./formulario-procedimento.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CampoMoedaComponent,
    HeaderComponent,
    IonButton,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonLabel,
    IonList,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonText,
    IonTextarea,
    IonToggle,
    ReactiveFormsModule,
  ],
})
export class FormularioProcedimentoComponent implements OnDestroy {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly feedbackFormulario = inject(FeedbackFormularioService);

  // Quando recebe um procedimento, o mesmo formulario passa a operar em edicao.
  readonly procedimento = input<ProcedimentoResponseDto | null>(null);
  readonly salvando = input(false);
  readonly erroExterno = input<string | null>(null);
  readonly salaoCobraValorTotalOnline = input(false);
  readonly sinalSemCobranca = input(false);
  readonly sinalSugerido = input<Pick<
    ProcedimentoResponseDto,
    'tipo_sinal' | 'valor_sinal'
  > | null>(null);

  readonly salvar = output<CriarProcedimentoDto>();
  readonly cancelar = output<void>();
  readonly alterarImagem = output<File | null>();
  readonly solicitarRemocaoImagem = output<void>();

  readonly errosCampos = signal<Record<string, string>>({});
  readonly tentouEnviar = signal(false);
  readonly erroImagem = signal<string | null>(null);
  readonly arquivoImagem = signal<File | null>(null);
  readonly urlPreviewImagem = signal<string | null>(null);

  private urlTemporariaImagem: string | null = null;

  readonly titulo = computed(() =>
    this.procedimento() ? 'Editar procedimento' : 'Novo procedimento',
  );

  readonly formulario = new FormGroup({
    nome: new FormControl('', { nonNullable: true }),
    descricao: new FormControl('', { nonNullable: true }),
    info_pre_procedimento: new FormControl('', { nonNullable: true }),
    duracao_horas: new FormControl<number | null>(null),
    duracao_minutos: new FormControl<number | null>(null),
    preco: new FormControl<number | null>(null),
    cobrar_sinal: new FormControl<boolean>(false, { nonNullable: true }),
    tipo_sinal: new FormControl<TipoSinal>('fixo', { nonNullable: true }),
    valor_sinal: new FormControl<number | null>(null),
    periodo_manutencao_dias: new FormControl<number | null>(null),
  });

  readonly cobrarSinal = toSignal(
    this.formulario.controls.cobrar_sinal.valueChanges.pipe(
      startWith(this.formulario.controls.cobrar_sinal.value),
    ),
    { initialValue: this.formulario.controls.cobrar_sinal.value },
  );

  readonly tipoSinal = toSignal(
    this.formulario.controls.tipo_sinal.valueChanges.pipe(
      startWith(this.formulario.controls.tipo_sinal.value),
    ),
    { initialValue: this.formulario.controls.tipo_sinal.value },
  );

  readonly precoAtual = toSignal(
    this.formulario.controls.preco.valueChanges.pipe(
      startWith(this.formulario.controls.preco.value),
    ),
    { initialValue: this.formulario.controls.preco.value },
  );

  readonly valorSinalAtual = toSignal(
    this.formulario.controls.valor_sinal.valueChanges.pipe(
      startWith(this.formulario.controls.valor_sinal.value),
    ),
    { initialValue: this.formulario.controls.valor_sinal.value },
  );

  readonly sinalDesabilitado = computed(() => this.precoAtual() === 0);

  readonly resumoSinalTexto = computed(() => {
    if (this.sinalDesabilitado() || !this.cobrarSinal()) {
      return null;
    }

    const preco = this.precoAtual();
    const valorInformado = Number(this.valorSinalAtual());
    if (
      preco === null ||
      preco <= 0 ||
      !Number.isFinite(valorInformado) ||
      valorInformado <= 0
    ) {
      return null;
    }

    const sinalCalculado =
      this.tipoSinal() === 'percentual'
        ? (preco * valorInformado) / 100
        : valorInformado;

    if (sinalCalculado > preco) {
      return null;
    }

    if (Math.abs(sinalCalculado - preco) < 0.001) {
      return 'Cobra 100% do valor como sinal.';
    }

    return `Sinal de ${formatarValor(sinalCalculado)} · Restante de ${formatarValor(preco - sinalCalculado)}`;
  });

  readonly opcoesHoras = computed(() => {
    const duracao = this.procedimento()?.duracao_min ?? 0;
    const horasExistentes = Math.floor(duracao / 60);
    if (horasExistentes <= 8) {
      return HORAS_PADRAO;
    }
    return [...HORAS_PADRAO, horasExistentes];
  });

  readonly opcoesMinutos = computed(() => {
    const duracao = this.procedimento()?.duracao_min ?? 0;
    const minutosExistentes = duracao % 60;
    if (MINUTOS_PADRAO.includes(minutosExistentes)) {
      return MINUTOS_PADRAO;
    }
    return [...MINUTOS_PADRAO, minutosExistentes].sort((a, b) => a - b);
  });

  constructor() {
    addIcons({ imageOutline });

    // Mantem o mesmo formulario preparado tanto para criacao quanto para edicao.
    effect(() => {
      const procedimento = this.procedimento();

      this.preencherFormulario(procedimento);
      this.limparSelecaoImagem(procedimento?.imagem_url ?? null);
    });

    // A lista pode terminar de carregar com o formulário já aberto; a sugestão
    // só entra enquanto a pessoa não mexeu em nada.
    effect(() => {
      const sugestao = this.sinalSugerido();

      untracked(() => {
        if (sugestao && !this.procedimento() && this.formulario.pristine) {
          this.formulario.patchValue({
            cobrar_sinal: sugestao.valor_sinal > 0,
            tipo_sinal: sugestao.tipo_sinal,
            valor_sinal: sugestao.valor_sinal,
          });
        }
      });
    });

    // Desabilita e zera o sinal quando o procedimento e gratuito (preco = 0).
    effect(() => {
      const desabilitado = this.sinalDesabilitado();
      const controleCobrar = this.formulario.controls.cobrar_sinal;
      const controleSinal = this.formulario.controls.valor_sinal;

      if (desabilitado) {
        if (controleCobrar.value) {
          controleCobrar.setValue(false, { emitEvent: true });
        }
        if (controleCobrar.enabled) {
          controleCobrar.disable({ emitEvent: false });
        }
        if (controleSinal.value !== 0) {
          controleSinal.setValue(0, { emitEvent: true });
        }
        if (controleSinal.enabled) {
          controleSinal.disable({ emitEvent: false });
        }
      } else {
        if (controleCobrar.disabled) {
          controleCobrar.enable({ emitEvent: false });
        }
        if (controleSinal.disabled) {
          controleSinal.enable({ emitEvent: false });
          if (controleSinal.value === 0) {
            controleSinal.setValue(null, { emitEvent: false });
          }
        }
      }
    });

    this.formulario.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.tentouEnviar()) {
        this.atualizarErrosCampos();
      }
    });
  }

  ngOnDestroy(): void {
    this.revogarUrlTemporaria();
  }

  aoTrocarTipoSinal(tipo?: TipoSinal): void {
    if (tipo && this.formulario.controls.tipo_sinal.value !== tipo) {
      this.formulario.controls.tipo_sinal.setValue(tipo, { emitEvent: true });
    }
    const controleSinal = this.formulario.controls.valor_sinal;
    if (!this.sinalDesabilitado()) {
      controleSinal.setValue(null, { emitEvent: true });
    }
    controleSinal.markAsTouched();
    controleSinal.updateValueAndValidity();
    if (this.tentouEnviar()) {
      this.atualizarErrosCampos();
    }
  }

  aoAlternarCobrarSinal(ativo: boolean): void {
    this.formulario.controls.cobrar_sinal.setValue(ativo, { emitEvent: true });
    if (!ativo) {
      this.formulario.controls.tipo_sinal.setValue('fixo', { emitEvent: true });
      this.formulario.controls.valor_sinal.setValue(0, { emitEvent: true });
    } else if (!this.formulario.controls.valor_sinal.value) {
      this.formulario.controls.valor_sinal.setValue(null, { emitEvent: true });
    }
    if (this.tentouEnviar()) {
      this.atualizarErrosCampos();
    }
  }

  async selecionarImagem(evento: Event): Promise<void> {
    const inputArquivo = evento.target as HTMLInputElement;
    const original = inputArquivo.files?.[0];

    this.erroImagem.set(null);

    if (!original) {
      return;
    }

    if (!TIPOS_IMAGEM_PERMITIDOS.includes(original.type)) {
      this.erroImagem.set('Selecione uma imagem JPEG, PNG ou WebP.');
      inputArquivo.value = '';
      return;
    }

    const arquivo =
      original.size > TAMANHO_MAXIMO_IMAGEM_BYTES
        ? await reduzirImagemGrande(original)
        : original;

    if (arquivo.size > TAMANHO_MAXIMO_IMAGEM_BYTES) {
      this.erroImagem.set('A imagem deve ter no máximo 5 MB.');
      inputArquivo.value = '';
      return;
    }

    this.revogarUrlTemporaria();
    this.urlTemporariaImagem = URL.createObjectURL(arquivo);
    this.arquivoImagem.set(arquivo);
    this.urlPreviewImagem.set(this.urlTemporariaImagem);
    this.alterarImagem.emit(arquivo);
  }

  removerSelecaoImagem(inputArquivo: HTMLInputElement): void {
    inputArquivo.value = '';
    this.erroImagem.set(null);
    this.limparSelecaoImagem(this.procedimento()?.imagem_url ?? null);
    this.alterarImagem.emit(null);
  }

  removerImagemAtual(): void {
    this.urlPreviewImagem.set(null);
    this.solicitarRemocaoImagem.emit();
  }

  enviarFormulario(): void {
    if (this.salvando()) {
      return;
    }

    this.tentouEnviar.set(true);
    this.formulario.markAllAsTouched();

    const resultado = this.validarDadosFormulario();

    if (!resultado.success) {
      this.errosCampos.set(this.mapearErros(resultado.error.issues));
      this.feedbackFormulario.avisarCamposInvalidos({
        container: this.elementRef.nativeElement,
      });
      return;
    }

    this.errosCampos.set({});
    this.salvar.emit(resultado.data);
  }

  cancelarFormulario(): void {
    if (this.salvando()) {
      return;
    }

    this.tentouEnviar.set(false);
    this.errosCampos.set({});
    this.cancelar.emit();
  }

  private atualizarErrosCampos(): void {
    const resultado = this.validarDadosFormulario();
    if (resultado.success) {
      this.errosCampos.set({});
      return;
    }
    this.errosCampos.set(this.mapearErros(resultado.error.issues));
  }

  private validarDadosFormulario() {
    const resultado = criarProcedimentoSchema.safeParse(this.dadosFormulario());
    if (!resultado.success) {
      return resultado;
    }

    if (
      !this.sinalDesabilitado() &&
      this.formulario.controls.cobrar_sinal.value &&
      resultado.data.valor_sinal <= 0
    ) {
      return criarProcedimentoSchema
        .refine(() => false, {
          path: ['valor_sinal'],
          message: 'Informe um valor de sinal maior que zero.',
        })
        .safeParse(this.dadosFormulario());
    }

    return resultado;
  }

  private mapearErros(
    issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
  ): Record<string, string> {
    const mapa: Record<string, string> = {};
    for (const issue of issues) {
      const campo = String(issue.path[0] ?? '');
      if (campo && !mapa[campo]) {
        mapa[campo] = issue.message;
      }
    }
    return mapa;
  }

  private preencherFormulario(
    procedimento: ProcedimentoResponseDto | null,
  ): void {
    this.tentouEnviar.set(false);
    this.errosCampos.set({});

    const duracaoHoras = procedimento
      ? Math.floor(procedimento.duracao_min / 60)
      : null;
    const duracaoMinutos = procedimento ? procedimento.duracao_min % 60 : null;

    this.formulario.reset(
      procedimento
        ? {
            nome: procedimento.nome,
            descricao: procedimento.descricao ?? '',
            info_pre_procedimento: procedimento.info_pre_procedimento ?? '',
            duracao_horas: duracaoHoras,
            duracao_minutos: duracaoMinutos,
            preco: procedimento.preco,
            cobrar_sinal: procedimento.valor_sinal > 0,
            tipo_sinal: procedimento.tipo_sinal,
            valor_sinal: procedimento.valor_sinal,
            periodo_manutencao_dias: procedimento.periodo_manutencao_dias,
          }
        : {
            nome: '',
            descricao: '',
            info_pre_procedimento: '',
            duracao_horas: null,
            duracao_minutos: null,
            preco: null,
            cobrar_sinal: false,
            tipo_sinal: 'fixo',
            valor_sinal: 0,
            periodo_manutencao_dias: null,
          },
    );
  }

  private limparSelecaoImagem(urlImagemAtual: string | null): void {
    this.revogarUrlTemporaria();
    this.arquivoImagem.set(null);
    this.urlPreviewImagem.set(urlImagemAtual);
    this.erroImagem.set(null);
  }

  private revogarUrlTemporaria(): void {
    if (!this.urlTemporariaImagem) {
      return;
    }

    URL.revokeObjectURL(this.urlTemporariaImagem);
    this.urlTemporariaImagem = null;
  }

  private dadosFormulario(): unknown {
    const dados = this.formulario.getRawValue();
    const temDuracao =
      dados.duracao_horas !== null || dados.duracao_minutos !== null;
    const duracaoMin = temDuracao
      ? (dados.duracao_horas ?? 0) * 60 + (dados.duracao_minutos ?? 0)
      : null;

    const valorSinalBruto = dados.valor_sinal as number | string | null;
    const valorSinalNormalizado =
      valorSinalBruto === null || valorSinalBruto === ''
        ? null
        : Number(valorSinalBruto);

    const periodoBruto = dados.periodo_manutencao_dias as number | string | null;
    const periodoNormalizado =
      periodoBruto === null || periodoBruto === ''
        ? undefined
        : Number(periodoBruto);

    const cobrarSinal = !this.sinalDesabilitado() && dados.cobrar_sinal;

    return {
      nome: dados.nome,
      descricao: dados.descricao,
      info_pre_procedimento: dados.info_pre_procedimento,
      duracao_min: duracaoMin,
      preco: dados.preco,
      tipo_sinal: cobrarSinal ? dados.tipo_sinal : 'fixo',
      valor_sinal: cobrarSinal ? valorSinalNormalizado : 0,
      periodo_manutencao_dias: periodoNormalizado,
    };
  }
}
