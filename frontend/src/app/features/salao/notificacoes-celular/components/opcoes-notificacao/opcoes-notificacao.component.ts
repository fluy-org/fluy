import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import {
  ANTECEDENCIA_PROXIMO_ATENDIMENTO_MIN,
  type AtualizarPreferenciasNotificacaoDto,
  type PreferenciasNotificacaoResponseDto,
} from '@fluy/schema';
import {
  IonSelect,
  IonSelectOption,
  IonText,
  IonToggle,
} from '@ionic/angular/standalone';
import { ROTULO_ANTECEDENCIA } from '@app/features/salao/notificacoes-celular/notificacoes-celular-data';

@Component({
  selector: 'app-opcoes-notificacao',
  standalone: true,
  imports: [IonSelect, IonSelectOption, IonText, IonToggle],
  templateUrl: './opcoes-notificacao.component.html',
  styleUrls: ['./opcoes-notificacao.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OpcoesNotificacaoComponent {
  readonly preferencias = input.required<PreferenciasNotificacaoResponseDto>();
  readonly alterar = output<AtualizarPreferenciasNotificacaoDto>();

  readonly antecedencias = ANTECEDENCIA_PROXIMO_ATENDIMENTO_MIN;
  readonly rotuloAntecedencia = ROTULO_ANTECEDENCIA;
}
