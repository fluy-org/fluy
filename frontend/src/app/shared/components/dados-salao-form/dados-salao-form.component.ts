import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  FUSOS_HORARIOS_BRASIL,
  UFS_BRASIL,
  type FusoHorarioBrasil,
} from '@fluy/schema';
import {
  formatarWhatsappInternacional,
  normalizarWhatsappInternacional,
} from '@fluy/schema';
import {
  IonButton,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { FieldErrorComponent } from '@app/shared/components/field-error/field-error.component';
import {
  formatarCep,
  normalizarCep,
  normalizarSubdominio,
  normalizarSubdominioEmDigitacao,
  ROTULOS_FUSO_HORARIO,
} from '@app/shared/utils/salao-utils';

@Component({
  selector: 'app-dados-salao-form',
  templateUrl: './dados-salao-form.component.html',
  styleUrls: ['./dados-salao-form.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FieldErrorComponent,
    IonButton,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    ReactiveFormsModule,
  ],
})
export class DadosSalaoFormComponent implements OnInit {
  private destroyRef = inject(DestroyRef);

  readonly formulario = input.required<FormGroup>();
  readonly buscandoCep = input(false);
  readonly erroCep = input<string | null>(null);
  readonly sugestoesSubdominio = input<string[]>([]);
  readonly modo = input<'onboarding' | 'edicao'>('onboarding');

  readonly cepCompleto = output<string>();
  readonly subdominioEditadoManualmente = output<void>();
  readonly sugestaoSelecionada = output<string>();

  readonly fusosHorarios: readonly FusoHorarioBrasil[] = FUSOS_HORARIOS_BRASIL;
  readonly rotulosFusoHorario = ROTULOS_FUSO_HORARIO;
  readonly ufsBrasil = UFS_BRASIL;
  readonly formatarWhatsapp = formatarWhatsappInternacional;
  readonly formatarCep = formatarCep;
  readonly origem = window.location.origin;

  private readonly subdominioAtual = signal('');
  readonly previaLink = computed(() => {
    const subdominio = this.subdominioAtual() || 'seu-salao';
    return `${this.origem}/s/${subdominio}`;
  });

  ngOnInit(): void {
    const controle = this.control('subdominio');
    this.subdominioAtual.set(String(controle.value ?? ''));

    controle.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((valor) => {
        this.subdominioAtual.set(String(valor ?? ''));
      });
  }

  control(nome: string) {
    return this.formulario().controls[nome];
  }

  atualizarWhatsapp(event: CustomEvent<{ value?: string | null }>): void {
    const valor = event.detail.value ?? '';
    const controle = this.control('contato_whatsapp');
    controle.setValue(normalizarWhatsappInternacional(valor));
    controle.markAsDirty();
  }

  marcarTocado(campo: string): void {
    const controle = this.control(campo);
    controle.markAsTouched();
    controle.updateValueAndValidity();
  }

  atualizarCep(event: CustomEvent<{ value?: string | null }>): void {
    const digitos = normalizarCep(event.detail.value ?? '');
    const controle = this.control('cep');
    controle.setValue(digitos);
    controle.markAsDirty();

    if (digitos.length === 8) {
      this.cepCompleto.emit(digitos);
    }
  }

  atualizarSubdominio(event: CustomEvent<{ value?: string | null }>): void {
    const valorBruto = event.detail.value ?? '';
    const normalizado = normalizarSubdominioEmDigitacao(valorBruto);
    const controle = this.control('subdominio');
    controle.setValue(normalizado);
    controle.markAsDirty();
    this.subdominioEditadoManualmente.emit();
  }

  finalizarSubdominio(): void {
    const controle = this.control('subdominio');
    const normalizado = normalizarSubdominio(String(controle.value ?? ''));
    if (normalizado !== controle.value) {
      controle.setValue(normalizado);
    }
    this.marcarTocado('subdominio');
  }

  usarSugestao(sugestao: string): void {
    this.sugestaoSelecionada.emit(sugestao);
  }
}
