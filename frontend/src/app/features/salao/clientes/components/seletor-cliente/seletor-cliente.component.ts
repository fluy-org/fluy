import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type { ClienteListaItemResponseDto } from '@fluy/schema';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonSearchbar,
  IonSpinner,
  IonText,
  InfiniteScrollCustomEvent,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { peopleOutline } from 'ionicons/icons';
import { EstadoVazioComponent } from '@app/shared/components/estado-vazio/estado-vazio.component';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { formatarWhatsapp } from '@app/shared/utils/formatacao';

@Component({
  selector: 'app-seletor-cliente',
  templateUrl: './seletor-cliente.component.html',
  styleUrls: ['./seletor-cliente.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    EstadoVazioComponent,
    HeaderComponent,
    IonButton,
    IonContent,
    IonHeader,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonSearchbar,
    IonSpinner,
    IonText,
  ],
})
export class SeletorClienteComponent {
  readonly titulo = input('Escolher cliente');
  readonly clientes = input.required<ClienteListaItemResponseDto[]>();
  readonly carregando = input(false);
  readonly erro = input<string | null>(null);
  readonly temMais = input(false);

  readonly buscar = output<string>();
  readonly selecionar = output<ClienteListaItemResponseDto>();
  readonly carregarMais = output<InfiniteScrollCustomEvent>();
  readonly cadastrar = output<void>();
  readonly tentarNovamente = output<void>();
  readonly fechar = output<void>();

  readonly formatarWhatsapp = formatarWhatsapp;

  constructor() {
    addIcons({ peopleOutline });
  }
}
