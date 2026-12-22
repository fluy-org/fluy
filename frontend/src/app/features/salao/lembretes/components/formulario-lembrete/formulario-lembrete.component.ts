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
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import type { LembreteResponseDto } from '@fluy/schema';
import { criarLembreteSchema } from '@fluy/schema';
import {
  IonButton,
  IonChip,
  IonContent,
  IonHeader,
  IonInput,
  IonTextarea,
  IonText,
} from '@ionic/angular/standalone';
import { extrairDataCivil } from '@app/shared/utils/data-civil';
import { zodValidator } from '@app/shared/utils/zod-validator';

// Criar e editar pedem os mesmos dois campos; o vínculo com cliente e
// agendamento vem do escopo de quem abre o formulário.
const dadosLembreteSchema = criarLembreteSchema.pick({
  texto: true,
  data_alvo: true,
});

import { HeaderComponent } from '@app/shared/components/header/header.component';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';

@Component({
  selector: 'app-formulario-lembrete',
  templateUrl: './formulario-lembrete.component.html',
  styleUrls: ['./formulario-lembrete.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    HeaderComponent,
    IonButton,
    IonChip,
    IonContent,
    IonHeader,
    IonInput,
    IonText,
    IonTextarea,
    ReactiveFormsModule,
  ],
})
export class FormularioLembreteComponent {
  private readonly feedbackFormulario = inject(FeedbackFormularioService);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  // Nulo cria; preenchido edita o lembrete informado.
  readonly lembrete = input<LembreteResponseDto | null>(null);
  readonly fusoHorario = input<string | null>(null);
  readonly clienteNome = input<string | null>(null);
  readonly salvando = input(false);
  readonly erroExterno = input<string | null>(null);

  readonly salvar = output<{ texto: string; data_alvo: string }>();
  readonly cancelar = output<void>();
  readonly trocarCliente = output<void>();
  readonly erroValidacao = signal<string | null>(null);
  readonly dataSelecionada = signal('');
  readonly modoData = signal<'semana' | 'mes' | 'personalizada' | null>(null);

  readonly titulo = computed(() =>
    this.lembrete() ? 'Editar lembrete' : 'Adicionar lembrete',
  );

  readonly formulario = new FormGroup({
    texto: new FormControl('', {
      nonNullable: true,
      validators: zodValidator(dadosLembreteSchema.shape.texto),
    }),
    data_alvo: new FormControl('', {
      nonNullable: true,
      validators: zodValidator(dadosLembreteSchema.shape.data_alvo),
    }),
  });

  constructor() {
    effect(() => this.preencherFormulario(this.lembrete()));
    this.formulario.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.erroValidacao.set(null));
  }

  mudarData(valor: string | number | null | undefined): void {
    const data = valor ? String(valor) : '';
    this.dataSelecionada.set(data);
    this.formulario.controls.data_alvo.setValue(data);
  }

  selecionarAtalho(atalho: 'semana' | 'mes'): void {
    this.modoData.set(atalho);
    const data =
      atalho === 'semana'
        ? this.calcularDataFutura({ dias: 7 })
        : this.calcularDataFutura({ meses: 1 });
    this.mudarData(data);
  }

  abrirSeletorData(): void {
    this.modoData.set('personalizada');
  }

  enviarFormulario(): void {
    if (this.salvando()) {
      return;
    }

    this.formulario.markAllAsTouched();
    this.erroValidacao.set(null);

    const resultado = dadosLembreteSchema.safeParse(
      this.formulario.getRawValue(),
    );

    if (!resultado.success) {
      const mensagem = this.formulario.controls.texto.invalid
        ? 'Escreva o que você quer lembrar.'
        : 'Escolha a data do lembrete.';
      this.erroValidacao.set(mensagem);
      this.feedbackFormulario.avisarCamposInvalidos({
        container: this.elementRef.nativeElement,
        mensagem,
      });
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

  private preencherFormulario(lembrete: LembreteResponseDto | null): void {
    const data = lembrete?.data_alvo ?? '';
    this.erroValidacao.set(null);
    this.dataSelecionada.set(data);
    if (!data) {
      this.modoData.set(null);
    } else if (data === this.calcularDataFutura({ dias: 7 })) {
      this.modoData.set('semana');
    } else if (data === this.calcularDataFutura({ meses: 1 })) {
      this.modoData.set('mes');
    } else {
      this.modoData.set('personalizada');
    }
    this.formulario.reset({
      texto: lembrete?.texto ?? '',
      data_alvo: data,
    });
  }

  private calcularDataFutura({
    dias = 0,
    meses = 0,
  }: {
    dias?: number;
    meses?: number;
  }): string {
    const hoje = extrairDataCivil({
      instante: new Date().toISOString(),
      fusoHorario: this.fusoHorario() ?? 'America/Sao_Paulo',
    });
    const [ano, mes, dia] = hoje.split('-').map(Number);

    if (meses > 0) {
      const mesDestinoZeroBased = mes - 1 + meses;
      const anoDestino = ano + Math.floor(mesDestinoZeroBased / 12);
      const mesDestino = mesDestinoZeroBased % 12;
      const ultimoDiaDoMes = new Date(
        Date.UTC(anoDestino, mesDestino + 1, 0),
      ).getUTCDate();
      const diaDestino = Math.min(dia, ultimoDiaDoMes);
      return [
        String(anoDestino),
        String(mesDestino + 1).padStart(2, '0'),
        String(diaDestino).padStart(2, '0'),
      ].join('-');
    }

    const alvo = new Date(Date.UTC(ano, mes - 1, dia + dias));
    return [
      String(alvo.getUTCFullYear()),
      String(alvo.getUTCMonth() + 1).padStart(2, '0'),
      String(alvo.getUTCDate()).padStart(2, '0'),
    ].join('-');
  }
}
