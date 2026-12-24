import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { PlataformaCelular } from '@app/features/salao/notificacoes-celular/contracts';

@Component({
  selector: 'app-passos-instalacao',
  standalone: true,
  templateUrl: './passos-instalacao.component.html',
  styleUrls: ['./passos-instalacao.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PassosInstalacaoComponent {
  readonly plataforma = input.required<PlataformaCelular>();
}
