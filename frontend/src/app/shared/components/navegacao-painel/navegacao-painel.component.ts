import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IonButton, IonIcon, IonText } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  cutOutline,
  peopleOutline,
  gridOutline,
  notificationsOutline,
} from 'ionicons/icons';
import { MenuPainelService } from '@app/shared/services/menu-painel.service';

const DISTANCIA_MINIMA_GESTO = 32;

@Component({
  selector: 'app-navegacao-painel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IonButton, IonIcon, IonText],
  templateUrl: './navegacao-painel.component.html',
  styleUrls: ['./navegacao-painel.component.scss'],
  host: {
    '(touchstart)': 'iniciarGesto($event)',
    '(touchend)': 'finalizarGesto($event)',
  },
})
export class NavegacaoPainelComponent {
  readonly menuPainel = inject(MenuPainelService);
  private inicioGestoY: number | null = null;

  readonly destinos = [
    { rota: '/painel/agenda', nome: 'Agenda', icone: 'calendar-outline' },
    {
      rota: '/painel/procedimentos',
      nome: 'Procedimentos',
      icone: 'cut-outline',
    },
    { rota: '/painel/clientes', nome: 'Clientes', icone: 'people-outline' },
    {
      rota: '/painel/lembretes',
      nome: 'Lembretes',
      icone: 'notifications-outline',
    },
  ];

  constructor() {
    addIcons({
      calendarOutline,
      cutOutline,
      peopleOutline,
      gridOutline,
      notificationsOutline,
    });
  }

  iniciarGesto(evento: TouchEvent): void {
    this.inicioGestoY = evento.touches[0]?.clientY ?? null;
  }

  finalizarGesto(evento: TouchEvent): void {
    const fim = evento.changedTouches[0]?.clientY;
    const inicio = this.inicioGestoY;
    this.inicioGestoY = null;

    if (
      inicio !== null &&
      fim !== undefined &&
      inicio - fim > DISTANCIA_MINIMA_GESTO
    ) {
      this.menuPainel.abrir();
    }
  }
}
