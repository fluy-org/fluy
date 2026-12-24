import { inject, Injectable } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import {
  INTERVALO_PERMISSAO_MS,
  LIMITE_PREPARO_APARELHO_MS,
} from '@app/features/salao/notificacoes-celular/notificacoes-celular-data';
import { comLimite } from '@app/features/salao/notificacoes-celular/utils/notificacoes-celular-utils';

// Usa o registro direto do navegador, e não o SwPush: ele só responde quando a
// página já está sob controle do service worker, o que não acontece depois de
// uma recarga forçada, e a tela ficaria esperando para sempre.
@Injectable({ providedIn: 'root' })
export class NavegadorNotificacoesService {
  private readonly swPush = inject(SwPush, { optional: true });

  estaLigado(): boolean {
    return this.swPush?.isEnabled ?? false;
  }

  temSuporte(): boolean {
    return (
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    );
  }

  ehIphoneOuIpad(): boolean {
    // O iPad se identifica como Mac; só a tela de toque o diferencia.
    return (
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.userAgent.includes('Macintosh') &&
        navigator.maxTouchPoints > 1)
    );
  }

  ehAndroid(): boolean {
    return /Android/.test(navigator.userAgent);
  }

  estaInstalado(): boolean {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  }

  permissao(): NotificationPermission {
    return Notification.permission;
  }

  // Quem libera pelas configurações do site, com a pergunta ainda aberta, deixa
  // o pedido do Chrome sem resposta para sempre.
  pedirPermissao(): Promise<NotificationPermission> {
    const pedido = Notification.requestPermission();

    return new Promise((resolve, reject) => {
      const relogio = setInterval(() => {
        if (this.permissao() !== 'default') {
          clearInterval(relogio);
          resolve(this.permissao());
        }
      }, INTERVALO_PERMISSAO_MS);

      pedido.then(resolve, reject).finally(() => clearInterval(relogio));
    });
  }

  async obterRegistro(): Promise<ServiceWorkerRegistration | null> {
    return (await navigator.serviceWorker.getRegistration()) ?? null;
  }

  async prepararRegistro(): Promise<ServiceWorkerRegistration | null> {
    try {
      return await comLimite({
        promessa: this.registrar(),
        limiteMs: LIMITE_PREPARO_APARELHO_MS,
      });
    } catch {
      return null;
    }
  }

  private async registrar(): Promise<ServiceWorkerRegistration> {
    // O Angular só registra até 30 s depois de abrir o app. Repetir o registro
    // do mesmo arquivo não cria outro.
    if (!(await this.obterRegistro())) {
      await navigator.serviceWorker.register('ngsw-worker.js');
    }

    return navigator.serviceWorker.ready;
  }
}
