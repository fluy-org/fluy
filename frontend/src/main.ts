import { configurarZodPortugues } from '@fluy/schema';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { APP_INITIALIZER, LOCALE_ID, enableProdMode } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules } from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app/app.routes';
import { AppComponent } from './app/app.component';
import { environment } from './environments/environment';
import { apiErrorInterceptor } from './app/core/interceptors/api-error.interceptor';
import { authInterceptor } from './app/core/interceptors/auth.interceptor';
import { baseUrlInterceptor } from './app/core/interceptors/base-url.interceptor';
import { AuthService } from './app/core/services/auth/auth.service';
import { ehRotaDaCliente } from './app/core/guards/sessao-verificada.guard';

configurarZodPortugues();
registerLocaleData(localePt, 'pt-BR');

if (environment.production) {
  enableProdMode();
}

// Factory function para o APP_INITIALIZER
export function initializeAppFactory(authService: AuthService) {
  return () => {
    const verificacao = authService.initialize();

    // A cliente não usa login: a página do salão abre sem esperar por ele. As
    // rotas que dependem da sessão esperam em sessaoVerificadaGuard.
    return ehRotaDaCliente(window.location.pathname) ? undefined : verificacao;
  };
}

bootstrapApplication(AppComponent, {
  providers: [
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideServiceWorker('ngsw-worker.js', {
      enabled: environment.serviceWorker,
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideHttpClient(
      withInterceptors([
        baseUrlInterceptor,
        apiErrorInterceptor,
        authInterceptor,
      ]),
    ),
    { // Executa a verificação de auth ANTES do app iniciar, menos na página da cliente
      provide: APP_INITIALIZER,
      useFactory: initializeAppFactory,
      deps: [AuthService],
      multi: true,
    },
  ],
});
