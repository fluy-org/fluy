import {
  APP_BASE_HREF,
  BrowserPlatformLocation,
  Location,
  LocationStrategy,
  PathLocationStrategy,
  PlatformLocation,
} from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HistoricoEtapasService } from './historico-etapas.service';

@Component({ template: '' })
class PaginaVaziaComponent {}

describe('Voltar do celular entre as etapas da página da cliente', () => {
  let historico: HistoricoEtapasService;
  const ouvinte = () => historico.aoNavegarNoHistorico();
  const etapaAtual = () =>
    (window.history.state as { etapaPaginaCliente?: number } | null)
      ?.etapaPaginaCliente ?? 0;
  const voltar = () =>
    new Promise<void>((resolver) => {
      window.addEventListener('popstate', () => resolver(), { once: true });
      window.history.back();
    });

  beforeEach(() => {
    historico = new HistoricoEtapasService();
    window.addEventListener('popstate', ouvinte);
  });

  afterEach(async () => {
    await historico.recolher();
    window.removeEventListener('popstate', ouvinte);
  });

  it('pede para desfazer uma etapa por vez', async () => {
    historico.sincronizar(1);
    historico.sincronizar(2);
    historico.sincronizar(3);

    await voltar();
    expect(historico.voltarPara()).toEqual({ profundidade: 2 });
    historico.sincronizar(2);

    await voltar();
    expect(historico.voltarPara()).toEqual({ profundidade: 1 });
  });

  it('retira a entrada quando a etapa é fechada pela tela', async () => {
    historico.sincronizar(3);
    await historico.recolher();

    expect(etapaAtual()).toBe(0);
    expect(historico.voltarPara()).toBeNull();
  });

  it('atende a etapa aberta enquanto o histórico ainda recuava', async () => {
    historico.sincronizar(3);
    const recuo = historico.recolher();
    historico.sincronizar(1);
    await recuo;

    expect(etapaAtual()).toBe(1);
    expect(historico.voltarPara()).toBeNull();
  });

  it('abre outra página depois de recolher as etapas', async () => {
    const caminhoInicial = window.location.pathname;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: PaginaVaziaComponent }]),
        { provide: Location, useClass: Location },
        { provide: LocationStrategy, useClass: PathLocationStrategy },
        { provide: PlatformLocation, useClass: BrowserPlatformLocation },
        { provide: APP_BASE_HREF, useValue: '/' },
      ],
    });
    const router = TestBed.inject(Router);
    router.initialNavigation();
    await router.navigateByUrl('/s/salao', { replaceUrl: true });

    try {
      historico.sincronizar(3);
      await historico.recolher();

      expect(await router.navigateByUrl('/s/salao/checkout/1')).toBeTrue();
      expect(window.location.pathname).toBe('/s/salao/checkout/1');
    } finally {
      window.history.replaceState(null, '', caminhoInicial);
    }
  });

  it('segura a etapa quando ela não pode ser desfeita', async () => {
    historico.sincronizar(2);
    await voltar();
    historico.sincronizar(2);

    expect(etapaAtual()).toBe(2);
  });
});
