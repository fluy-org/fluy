import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SalaoPublicoResponseDto } from '@fluy/schema';

@Component({
  selector: 'app-cabecalho-publico',
  standalone: true,
  imports: [],
  templateUrl: './cabecalho-publico.component.html',
  styleUrls: ['./cabecalho-publico.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CabecalhoPublicoComponent {
  readonly salao = input.required<SalaoPublicoResponseDto>();
}
