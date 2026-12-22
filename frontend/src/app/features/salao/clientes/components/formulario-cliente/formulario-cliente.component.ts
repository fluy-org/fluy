import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import type {
  ClienteDuplicadoDto,
  ClienteResponseDto,
  CriarClienteDto,
} from '@fluy/schema';
import { criarClienteSchema } from '@fluy/schema';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonInput,
  IonText,
  IonTextarea,
} from '@ionic/angular/standalone';
import { CampoWhatsappComponent } from '@app/shared/components/campo-whatsapp/campo-whatsapp.component';
import { FieldErrorComponent } from '@app/shared/components/field-error/field-error.component';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';
import { aplicarErrosZodNoFormulario } from '@app/shared/utils/zod-form-errors';
import { zodValidator } from '@app/shared/utils/zod-validator';

import { HeaderComponent } from '@app/shared/components/header/header.component';

@Component({
  selector: 'app-formulario-cliente',
  templateUrl: './formulario-cliente.component.html',
  styleUrls: ['./formulario-cliente.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CampoWhatsappComponent,
    FieldErrorComponent,
    HeaderComponent,
    IonButton,
    IonContent,
    IonHeader,
    IonInput,
    IonText,
    IonTextarea,
    ReactiveFormsModule,
  ],
})
export class FormularioClienteComponent {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly feedbackFormulario = inject(FeedbackFormularioService);

  readonly cliente = input<ClienteResponseDto | null>(null);
  readonly salvando = input(false);
  readonly erroExterno = input<string | null>(null);
  readonly clienteDuplicado = input<ClienteDuplicadoDto | null>(null);

  readonly salvar = output<CriarClienteDto>();
  readonly cancelar = output<void>();
  readonly abrirDuplicada = output<string>();
  readonly reativarDuplicada = output<string>();
  readonly erroValidacao = signal<string | null>(null);

  readonly titulo = computed(() =>
    this.cliente() ? 'Editar cliente' : 'Nova cliente',
  );

  readonly formulario = new FormGroup(
    {
      nome: new FormControl('', { nonNullable: true }),
      whatsapp: new FormControl('', { nonNullable: true }),
      observacoes: new FormControl('', { nonNullable: true }),
    },
    {
      updateOn: 'blur',
      validators: [zodValidator(criarClienteSchema)],
    },
  );

  constructor() {
    effect(() => this.preencherFormulario(this.cliente()));
  }

  enviarFormulario(): void {
    if (this.salvando()) {
      return;
    }

    this.formulario.markAllAsTouched();
    this.erroValidacao.set(null);

    const resultado = criarClienteSchema.safeParse(this.dadosFormulario());

    if (!resultado.success) {
      aplicarErrosZodNoFormulario({
        formulario: this.formulario,
        issues: resultado.error.issues,
      });
      this.feedbackFormulario.avisarCamposInvalidos({
        container: this.elementRef.nativeElement,
      });
      this.erroValidacao.set('Revise os campos destacados acima.');
      return;
    }

    this.salvar.emit(resultado.data);
  }

  cancelarFormulario(): void {
    if (this.salvando()) {
      return;
    }

    this.erroValidacao.set(null);
    this.cancelar.emit();
  }

  private preencherFormulario(cliente: ClienteResponseDto | null): void {
    this.erroValidacao.set(null);
    this.formulario.reset({
      nome: cliente?.nome ?? '',
      whatsapp: cliente?.whatsapp ?? '',
      observacoes: cliente?.observacoes ?? '',
    });
  }

  private dadosFormulario(): unknown {
    const dados = this.formulario.getRawValue();
    const observacoes = dados.observacoes.trim();

    return {
      ...dados,
      observacoes: observacoes || undefined,
    };
  }
}
