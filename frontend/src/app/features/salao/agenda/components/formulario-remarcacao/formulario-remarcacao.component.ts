import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  ElementRef,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import type {
  AgendamentoDetalheResponseDto,
  AvaliacaoHorarioAgendamentoResponseDto,
  HorariosLivresResponseDto,
  RemarcarAgendamentoDto,
} from '@fluy/schema';
import { remarcarAgendamentoSchema } from '@fluy/schema';
import {
  AlertController,
  IonButton,
  IonContent,
  IonHeader,
} from '@ionic/angular/standalone';
import type { GradeDoMes } from '@app/shared/contracts/calendario.types';
import { EscolhaHorarioComponent } from '@app/shared/components/escolha-horario/escolha-horario.component';
import { HoraSalaoPipe } from '@app/shared/pipes/hora-salao.pipe';
import { RotuloAvaliacaoPipe } from '@app/shared/pipes/rotulo-avaliacao.pipe';
import { zodValidator } from '@app/shared/utils/zod-validator';
import {
  extrairDataCivil,
  formatarDataPorExtenso,
} from '@app/shared/utils/data-civil';

import { HeaderComponent } from '@app/shared/components/header/header.component';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';

@Component({
  selector: 'app-formulario-remarcacao',
  templateUrl: './formulario-remarcacao.component.html',
  styleUrls: ['./formulario-remarcacao.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    HeaderComponent,
    EscolhaHorarioComponent,
    HoraSalaoPipe,
    IonButton,
    IonContent,
    IonHeader,
    ReactiveFormsModule,
    RotuloAvaliacaoPipe,
  ],
})
export class FormularioRemarcacaoComponent {
  private readonly feedbackFormulario = inject(FeedbackFormularioService);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly alertController = inject(AlertController);
  private readonly rotuloAvaliacao = new RotuloAvaliacaoPipe();

  readonly agendamento = input.required<AgendamentoDetalheResponseDto>();
  readonly mes = input.required<string>();
  readonly grade = input.required<GradeDoMes>();
  readonly carregandoDias = input(false);
  readonly erroDias = input<string | null>(null);
  readonly horarios = input<HorariosLivresResponseDto['horarios']>([]);
  readonly carregandoHorarios = input(false);
  readonly erroHorarios = input<string | null>(null);
  readonly avaliando = input(false);
  readonly avaliacao = input<AvaliacaoHorarioAgendamentoResponseDto | null>(
    null,
  );
  readonly salvando = input(false);
  readonly erroExterno = input<string | null>(null);

  readonly mudarMes = output<string>();
  readonly tentarNovamenteDias = output<void>();
  readonly escolherData = output<string>();
  readonly escolherHorario = output<string>();
  readonly confirmar = output<RemarcarAgendamentoDto>();
  readonly cancelar = output<void>();

  readonly erroValidacao = signal<string | null>(null);

  readonly formulario = new FormGroup(
    {
      data: new FormControl('', { nonNullable: true }),
      hora_inicio: new FormControl('', { nonNullable: true }),
      confirmar_excecoes: new FormControl(false, { nonNullable: true }),
    },
    {
      updateOn: 'change',
      validators: [zodValidator(remarcarAgendamentoSchema)],
    },
  );

  readonly dataAtualPorExtenso = computed(() =>
    formatarDataPorExtenso(
      extrairDataCivil({
        instante: this.agendamento().inicio_em,
        fusoHorario: this.agendamento().fuso_horario,
      }),
    ),
  );

  readonly dataMinima = computed(() =>
    extrairDataCivil({
      instante: new Date().toISOString(),
      fusoHorario: this.agendamento().fuso_horario,
    }),
  );

  mudarData(valor: unknown): void {
    if (typeof valor !== 'string') {
      return;
    }

    this.formulario.patchValue({ data: valor, hora_inicio: '' });
    this.limparConfirmacao();
    this.escolherData.emit(valor);
  }

  mudarHorario(horaInicio: string): void {
    this.formulario.controls.hora_inicio.setValue(horaInicio);
    this.limparConfirmacao();
    this.escolherHorario.emit(horaInicio);
  }

  dataPorExtenso(data: string): string {
    return formatarDataPorExtenso(data);
  }

  async enviarFormulario(): Promise<void> {
    if (this.salvando() || this.avaliando()) {
      return;
    }

    this.formulario.markAllAsTouched();
    this.erroValidacao.set(null);

    const { data, hora_inicio } = this.formulario.getRawValue();
    if (!data || !hora_inicio) {
      this.avisarErro(
        data ? 'Escolha o novo horário.' : 'Escolha o novo dia e o horário.',
      );
      return;
    }

    const resultado = remarcarAgendamentoSchema.safeParse(
      this.formulario.getRawValue(),
    );

    if (!resultado.success) {
      this.avisarErro(
        resultado.error.issues[0]?.message ??
          'Escolha a nova data e o horário.',
      );
      return;
    }

    const avaliacao = this.avaliacao();

    if (!avaliacao || avaliacao.status === 'indisponivel') {
      this.avisarErro('Escolha um horário disponível.');
      return;
    }

    if (
      avaliacao.status === 'requer_confirmacao' &&
      !resultado.data.confirmar_excecoes
    ) {
      await this.confirmarEncaixeNoAlerta(avaliacao);
      return;
    }

    this.confirmar.emit(resultado.data);
  }

  private async confirmarEncaixeNoAlerta(
    avaliacao: AvaliacaoHorarioAgendamentoResponseDto,
  ): Promise<void> {
    const mensagens = avaliacao.avisos
      .map((aviso) => this.rotuloAvaliacao.transform(aviso))
      .join(' ');
    const alerta = await this.alertController.create({
      header: 'Confirmar encaixe',
      message: mensagens || 'Este horário requer confirmação para remarcar.',
      buttons: [
        {
          text: 'Voltar',
          role: 'cancel',
          handler: () => {
            this.formulario.controls.confirmar_excecoes.setValue(false);
          },
        },
        {
          text: 'Confirmar e remarcar',
          handler: () => {
            this.formulario.controls.confirmar_excecoes.setValue(true);
            void this.enviarFormulario();
          },
        },
      ],
    });

    await alerta.present();
  }

  cancelarFormulario(): void {
    if (this.salvando()) {
      return;
    }

    this.cancelar.emit();
  }

  private avisarErro(mensagem: string): void {
    this.erroValidacao.set(mensagem);
    this.feedbackFormulario.avisarCamposInvalidos({
      container: this.elementRef.nativeElement,
      mensagem,
    });
  }

  private limparConfirmacao(): void {
    this.formulario.controls.confirmar_excecoes.setValue(false);
    this.erroValidacao.set(null);
  }
}
