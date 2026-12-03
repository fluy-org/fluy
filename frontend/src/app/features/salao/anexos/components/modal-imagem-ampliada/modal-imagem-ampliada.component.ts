import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';

@Component({
  selector: 'app-modal-imagem-ampliada',
  templateUrl: './modal-imagem-ampliada.component.html',
  styleUrls: ['./modal-imagem-ampliada.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonModal,
    IonTitle,
    IonToolbar,
  ],
})
export class ModalImagemAmpliadaComponent {
  readonly url = input<string | null>(null);
  readonly titulo = input('Imagem');
  readonly fechar = output<void>();

  constructor() {
    addIcons({ closeOutline });
  }
}
