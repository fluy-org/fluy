import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IonContent, IonIcon, IonText } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { calendarOutline } from 'ionicons/icons';

@Component({
  selector: 'app-cliente-pwa-page',
  standalone: true,
  imports: [IonContent, IonIcon, IonText],
  templateUrl: './cliente-pwa.page.html',
  styleUrls: ['./cliente-pwa.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientePwaPage {
  constructor() {
    addIcons({ calendarOutline });
  }
}
