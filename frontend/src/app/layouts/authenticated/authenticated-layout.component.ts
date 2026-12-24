import { Component, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  AlertController,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonMenu,
  IonMenuToggle,
  IonRouterLink,
  IonRouterOutlet,
  IonSplitPane,
  IonTitle,
  IonToolbar,
  IonButton,
  IonIcon,
  IonModal,
  NavController,
} from '@ionic/angular/standalone';
import { AuthService } from '@app/core/services/auth/auth.service';
import { AgendaService } from '@app/features/salao/agenda/services/agenda.service';
import { CentralAvisosComponent } from '@app/features/avisos/components/central-avisos/central-avisos.component';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  calendarOutline,
  checkmarkDoneOutline,
  cutOutline,
  flagOutline,
  logOutOutline,
  notificationsOutline,
  peopleOutline,
  phonePortraitOutline,
  settingsOutline,
  statsChartOutline,
  timeOutline,
} from 'ionicons/icons';
import { NotificacoesCelularService } from '@app/features/salao/notificacoes-celular/services/notificacoes-celular.service';
import { MenuPainelService } from '@app/shared/services/menu-painel.service';
import {
  DESTINOS_GAVETA_PAINEL,
  DESTINOS_MENU_PAINEL,
} from './authenticated-data';

@Component({
  selector: 'app-authenticated-layout',
  templateUrl: './authenticated-layout.component.html',
  styleUrls: ['./authenticated-layout.component.scss'],
  standalone: true,
  imports: [
    IonButton,
    IonIcon,
    IonModal,
    IonContent,
    IonHeader,
    IonItem,
    IonLabel,
    IonList,
    IonMenu,
    IonMenuToggle,
    IonRouterLink,
    IonRouterOutlet,
    IonSplitPane,
    IonTitle,
    IonToolbar,
    RouterLink,
    CentralAvisosComponent,
  ],
})
export class AuthenticatedLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly agendaService = inject(AgendaService);
  private readonly navController = inject(NavController);
  private readonly alertController = inject(AlertController);
  private readonly notificacoesCelularService = inject(
    NotificacoesCelularService,
  );
  readonly menuPainel = inject(MenuPainelService);

  readonly destinosMenu = DESTINOS_MENU_PAINEL;
  readonly destinosGaveta = DESTINOS_GAVETA_PAINEL;
  readonly saindo = signal(false);

  constructor() {
    addIcons({
      addCircleOutline,
      calendarOutline,
      checkmarkDoneOutline,
      cutOutline,
      flagOutline,
      logOutOutline,
      notificationsOutline,
      peopleOutline,
      phonePortraitOutline,
      settingsOutline,
      statsChartOutline,
      timeOutline,
    });

    // O Ionic pode manter o painel vivo durante o login: acompanhar a sessão
    // cobre também a troca de conta sem recriar esta tela.
    effect(() => {
      if (this.authService.isAuthenticated()) {
        untracked(() => {
          void this.notificacoesCelularService.soltarAparelhoDeOutraConta();
        });
      }
    });
  }

  irPara(rota: string): void {
    this.menuPainel.fechar();
    void this.navController.navigateRoot(rota);
  }

  abrirAgendamento(agendamentoId: string): void {
    // Se o detalhe já está aberto, navegar para a mesma rota não o atualiza.
    if (this.agendaService.agendamento()?.id === agendamentoId) {
      void this.agendaService.getEntidade(agendamentoId).catch(() => {});
    }

    void this.router.navigate(['/painel/agenda', agendamentoId]);
  }

  async sair(): Promise<void> {
    if (this.saindo() || !(await this.confirmarSaida())) {
      return;
    }

    this.saindo.set(true);

    try {
      await this.authService.logout();
    } finally {
      this.menuPainel.fechar();
      this.saindo.set(false);
    }
  }

  private async confirmarSaida(): Promise<boolean> {
    const alerta = await this.alertController.create({
      header: 'Sair da conta',
      message: 'Para voltar ao painel, você vai precisar entrar de novo.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Sair', role: 'confirm' },
      ],
    });

    await alerta.present();
    const { role } = await alerta.onDidDismiss();

    return role === 'confirm';
  }
}
