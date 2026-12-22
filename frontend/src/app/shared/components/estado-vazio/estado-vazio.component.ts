import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IonIcon, IonText } from '@ionic/angular/standalone';

@Component({
  selector: 'app-estado-vazio',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon, IonText],
  templateUrl: './estado-vazio.component.html',
  styleUrls: ['./estado-vazio.component.scss'],
})
export class EstadoVazioComponent {
  readonly icone = input.required<string>();
  readonly titulo = input.required<string>();
  readonly descricao = input<string>();
}
