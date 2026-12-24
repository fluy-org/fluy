import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { comSalaoGuard } from './core/guards/com-salao.guard';
import { semSalaoGuard } from './core/guards/sem-salao.guard';
import { sessaoVerificadaGuard } from './core/guards/sessao-verificada.guard';
import { AUTH_ROUTES } from './features/auth/auth.routes';
import { AuthenticatedLayoutComponent } from './layouts/authenticated/authenticated-layout.component';
import { PublicLayoutComponent } from './layouts/public/public-layout.component';

const redirecionarPwaClienteGuard: CanActivateFn = () => {
  const router = inject(Router);

  try {
    const rota = localStorage.getItem('fluy:pwa:rota-cliente');

    if (rota && /^\/s\/[^/?#]+(?:\/.*)?$/.test(rota)) {
      return router.parseUrl(rota);
    }
  } catch {
    return true;
  }

  return true;
};

export const routes: Routes = [
  {
    path: 'painel',
    canMatch: [sessaoVerificadaGuard],
    component: AuthenticatedLayoutComponent,
    canActivate: [authGuard, comSalaoGuard],
    loadChildren: () =>
      import('./layouts/authenticated/authenticated.routes').then(
        (m) => m.AUTHENTICATED_ROUTES,
      ),
  },
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: '', redirectTo: 'login', pathMatch: 'full' },
      {
        path: 'retorno-pagamento',
        loadComponent: () =>
          import('./features/pagina-cliente/pages/retorno-pagamento/retorno-pagamento.page').then(
            (m) => m.RetornoPagamentoPage,
          ),
      },
      // O Angular recusa guard em rota que só redireciona.
      ...AUTH_ROUTES.map((rota) =>
        rota.redirectTo === undefined
          ? { ...rota, canMatch: [sessaoVerificadaGuard] }
          : rota,
      ),
      {
        path: 'onboarding',
        canMatch: [sessaoVerificadaGuard],
        canActivate: [authGuard, semSalaoGuard],
        loadChildren: () =>
          import('./features/salao/onboarding/onboarding.routes').then(
            (m) => m.ONBOARDING_ROUTES,
          ),
      },
      {
        path: 'cliente',
        pathMatch: 'full',
        canActivate: [redirecionarPwaClienteGuard],
        loadComponent: () =>
          import('./features/pagina-cliente/pages/cliente-pwa/cliente-pwa.page').then(
            (m) => m.ClientePwaPage,
          ),
      },
      {
        path: 's/:subdominio',
        loadChildren: () =>
          import('./features/pagina-cliente/pagina-cliente.routes').then(
            (m) => m.PAGINA_CLIENTE_ROUTES,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '/login' },
];
