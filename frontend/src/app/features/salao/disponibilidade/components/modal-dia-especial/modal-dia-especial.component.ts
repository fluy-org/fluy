import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  atualizarOverrideDisponibilidadeSchema,
  dataDisponibilidadeSchema,
  type AtualizarOverrideDisponibilidadeDto,
  type OverrideDisponibilidadeResponseDto,
} from '@fluy/schema';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonFooter,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonModal,
  IonRadio,
  IonRadioGroup,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, trashOutline } from 'ionicons/icons';
import {
  calcularProximoIntervalo,
  formatarDataDiaEspecial,
} from '@app/features/salao/disponibilidade/utils/disponibilidade-utils';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';

type JanelaEspecialFormGroup = FormGroup<{
  hora_inicio: FormControl<string>;
  hora_fim: FormControl<string>;
}>;

@Component({
  selector: 'app-modal-dia-especial',
  templateUrl: './modal-dia-especial.component.html',
  styleUrls: ['./modal-dia-especial.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonDatetime,
    IonFooter,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonModal,
    IonRadio,
    IonRadioGroup,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
    ReactiveFormsModule,
  ],
})
export class ModalDiaEspecialComponent {
  private readonly feedbackFormulario = inject(FeedbackFormularioService);
  private readonly conteudoModal = viewChild<
    string,
    ElementRef<HTMLElement>
  >('conteudoModal', { read: ElementRef });

  readonly aberto = input.required<boolean>();
  readonly overrideEmEdicao = input<OverrideDisponibilidadeResponseDto | null>(
    null,
  );
  readonly dataMinima = input.required<string>();
  readonly salvando = input<boolean>(false);
  readonly erroExterno = input<string | null>(null);

  readonly fechar = output<void>();
  readonly limparErroExterno = output<void>();
  readonly salvar = output<{
    data: string;
    dados: AtualizarOverrideDisponibilidadeDto;
  }>();

  readonly dataSelecionada = signal<string>('');
  readonly fechado = signal<boolean>(true);
  readonly janelas = signal<JanelaEspecialFormGroup[]>([]);
  readonly erroValidacao = signal<string | null>(null);

  readonly editando = computed(() => this.overrideEmEdicao() !== null);
  readonly tituloModal = computed(() =>
    this.editando() ? 'Editar dia especial' : 'Adicionar dia especial',
  );
  readonly dataFormatadaEdicao = computed(() => {
    const data = this.dataSelecionada();
    return data ? formatarDataDiaEspecial(data) : '';
  });
  readonly erroExibido = computed(
    () => this.erroValidacao() ?? this.erroExterno(),
  );

  constructor() {
    addIcons({ addOutline, trashOutline });

    effect(() => {
      if (!this.aberto()) {
        return;
      }

      const override = this.overrideEmEdicao();
      this.erroValidacao.set(null);

      if (override) {
        this.dataSelecionada.set(override.data);
        this.fechado.set(override.fechado);
        this.janelas.set(
          override.janelas.length > 0
            ? override.janelas.map((janela) => this.criarJanelaForm(janela))
            : [
                this.criarJanelaForm({
                  hora_inicio: '09:00',
                  hora_fim: '18:00',
                }),
              ],
        );
      } else {
        this.dataSelecionada.set(this.dataMinima());
        this.fechado.set(true);
        this.janelas.set([
          this.criarJanelaForm({ hora_inicio: '09:00', hora_fim: '18:00' }),
        ]);
      }
    });
  }

  aoAlterarData(valor: string | string[] | null | undefined): void {
    const texto = Array.isArray(valor) ? valor[0] : valor;
    if (!texto) {
      return;
    }

    this.dataSelecionada.set(texto.slice(0, 10));
    this.limparErros();
  }

  aoAlterarTipo(valor: boolean): void {
    this.fechado.set(Boolean(valor));
    this.limparErros();

    if (!valor && this.janelas().length === 0) {
      this.janelas.set([
        this.criarJanelaForm({ hora_inicio: '09:00', hora_fim: '18:00' }),
      ]);
    }
  }

  adicionarPeriodo(): void {
    const atuais = this.janelas().map((grupo) => grupo.getRawValue());
    const proximo = calcularProximoIntervalo(atuais);

    if (!proximo) {
      this.erroValidacao.set(
        'Não há horário disponível após o último período deste dia.',
      );
      return;
    }

    this.janelas.update((lista) => [...lista, this.criarJanelaForm(proximo)]);
    this.limparErros();
  }

  removerPeriodo(grupoRemovido: JanelaEspecialFormGroup): void {
    this.janelas.update((lista) =>
      lista.filter((grupo) => grupo !== grupoRemovido),
    );
    this.limparErros();
  }

  limparErros(): void {
    this.erroValidacao.set(null);
    this.limparErroExterno.emit();
  }

  confirmar(): void {
    if (this.salvando()) {
      return;
    }

    const data = this.dataSelecionada();
    const validacaoData = dataDisponibilidadeSchema.safeParse(data);
    if (!validacaoData.success) {
      this.avisarErro(
        validacaoData.error.issues[0]?.message ?? 'Escolha uma data válida.',
      );
      return;
    }

    const dadosBrutos: AtualizarOverrideDisponibilidadeDto = this.fechado()
      ? { fechado: true }
      : {
          fechado: false,
          janelas: this.janelas().map((grupo) => grupo.getRawValue()),
        };

    const validacao =
      atualizarOverrideDisponibilidadeSchema.safeParse(dadosBrutos);
    if (!validacao.success) {
      this.avisarErro(
        validacao.error.issues[0]?.message ??
          'Revise os horários informados antes de salvar.',
      );
      return;
    }

    this.erroValidacao.set(null);
    this.salvar.emit({
      data: validacaoData.data,
      dados: validacao.data,
    });
  }

  private avisarErro(mensagem: string): void {
    this.erroValidacao.set(mensagem);

    const container = this.conteudoModal()?.nativeElement;
    if (container) {
      this.feedbackFormulario.avisarCamposInvalidos({ container, mensagem });
    }
  }

  private criarJanelaForm({
    hora_inicio,
    hora_fim,
  }: {
    hora_inicio: string;
    hora_fim: string;
  }): JanelaEspecialFormGroup {
    return new FormGroup({
      hora_inicio: new FormControl(hora_inicio, { nonNullable: true }),
      hora_fim: new FormControl(hora_fim, { nonNullable: true }),
    });
  }
}
