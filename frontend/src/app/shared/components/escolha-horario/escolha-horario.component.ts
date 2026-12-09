import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import type { HorariosLivresResponseDto } from '@fluy/schema';
import {
  IonButton,
  IonIcon,
  IonInput,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { logoWhatsapp } from 'ionicons/icons';
import { CalendarioMesComponent } from '@app/shared/components/calendario-mes/calendario-mes.component';
import type { GradeDoMes } from '@app/shared/contracts/calendario.types';
import { formatarMesPorExtenso } from '@app/shared/utils/calendario';

@Component({
  selector: 'app-escolha-horario',
  standalone: true,
  imports: [IonButton, IonIcon, IonInput, IonSpinner, IonText, CalendarioMesComponent],
  templateUrl: './escolha-horario.component.html',
  styleUrls: ['./escolha-horario.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EscolhaHorarioComponent {
  readonly mes = input.required<string>();
  readonly grade = input.required<GradeDoMes>();
  readonly data = input<string>('');
  readonly horarios = input<HorariosLivresResponseDto['horarios']>([]);
  readonly horaSelecionada = input<string | null>(null);
  readonly carregandoHorarios = input(false);
  readonly carregandoDias = input(false);
  readonly erro = input<string | null>(null);
  readonly mostrarCabecalho = input(true);
  readonly permitirEncaixe = input(false);
  readonly desabilitado = input(false);
  readonly mesSemVagas = input(false);
  readonly proximoMesComVaga = input<string | null>(null);
  readonly buscandoProximoMes = input(false);
  readonly contatoWhatsapp = input<string | null>(null);

  readonly mudarMes = output<string>();
  readonly selecionarData = output<string>();
  readonly selecionarHora = output<string>();
  readonly tentarNovamente = output<void>();

  readonly encaixeAberto = signal(false);
  readonly valorEncaixe = signal('');
  readonly formatarMes = formatarMesPorExtenso;

  constructor() {
    addIcons({ logoWhatsapp });
  }

  readonly urlWhatsapp = computed(() => {
    const numero = this.contatoWhatsapp()?.replace(/\D/g, '');
    return numero ? `https://wa.me/${numero}` : null;
  });

  readonly dataFormatada = computed(() => {
    const data = this.data();
    if (!data) return '';
    const [ano, mes, dia] = data.split('-').map(Number);
    const dt = new Date(Date.UTC(ano, mes - 1, dia));
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'UTC',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(dt);
  });

  alternarEncaixe(): void {
    this.encaixeAberto.update((aberto) => !aberto);
  }

  selecionarHorarioEncaixe(valor: unknown): void {
    const texto = typeof valor === 'string' ? valor.trim() : '';
    this.valorEncaixe.set(texto);

    if (!texto) {
      this.selecionarHora.emit('');
      return;
    }

    if (/^\d{2}:\d{2}$/.test(texto)) {
      this.selecionarHora.emit(texto);
    }
  }
}
