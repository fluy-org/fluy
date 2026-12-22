import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { filter } from 'rxjs';
import { CampoFocadoService } from '@app/core/services/campo-focado/campo-focado.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    inject(CampoFocadoService).manterVisivel();

    this.router.events
      .pipe(
        filter(
          (evento): evento is NavigationEnd => evento instanceof NavigationEnd,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((evento) => {
        this.atualizarManifest(evento.urlAfterRedirects);
      });
  }

  private atualizarManifest(url: string): void {
    const link = this.document.querySelector('link[rel="manifest"]');
    if (!link) return;

    const rotaCliente =
      url.startsWith('/s/') ||
      url === '/cliente' ||
      url.startsWith('/retorno-pagamento');
    const hrefAlvo = rotaCliente
      ? '/manifest-cliente.webmanifest'
      : '/manifest.webmanifest';

    if (link.getAttribute('href') !== hrefAlvo) {
      link.setAttribute('href', hrefAlvo);
    }
  }
}
