import { Component, input, output } from '@angular/core';
import { addIcons } from 'ionicons';
import { chevronBackOutline } from 'ionicons/icons';
import {
  IonButtons,
  IonBackButton,
  IonButton,
  IonIcon,
  IonTitle,
  IonMenuButton,
  IonToolbar,
} from '@ionic/angular/standalone';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  standalone: true,
  imports: [
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonTitle,
    IonMenuButton,
    IonToolbar,
  ],
})
export class HeaderComponent {
  constructor() {
    addIcons({ chevronBackOutline });
  }

  readonly titulo = input.required<string>();
  readonly voltarPara = input<string | null>();
  readonly fechavel = input(false);
  readonly fechar = output<void>();
}
