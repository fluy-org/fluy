import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonIcon, IonText } from '@ionic/angular/standalone';
import type { SalaoSetupResponseDto } from '@fluy/schema';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  checkmarkCircle,
  shareSocialOutline,
} from 'ionicons/icons';
import {
  listarPendenciasOperacao,
  montarTextoPendencias,
} from '@app/features/salao/primeiros-passos/primeiros-passos-utils';

@Component({
  selector: 'app-status-operacao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonIcon, IonText, RouterLink],
  templateUrl: './status-operacao.component.html',
  styleUrls: ['./status-operacao.component.scss'],
})
export class StatusOperacaoComponent {
  readonly setup = input.required<SalaoSetupResponseDto>();
  readonly mostrarRevisao = input(true);
  readonly compartilhar = output<void>();

  readonly pendencias = computed(() => listarPendenciasOperacao(this.setup()));
  readonly pronto = computed(() => this.pendencias().length === 0);
  readonly textoPendencias = computed(() =>
    montarTextoPendencias(this.pendencias()),
  );

  constructor() {
    addIcons({ alertCircleOutline, checkmarkCircle, shareSocialOutline });
  }
}
