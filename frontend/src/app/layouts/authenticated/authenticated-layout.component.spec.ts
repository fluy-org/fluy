import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AlertController, NavController } from '@ionic/angular/standalone';
import { AuthService } from '@app/core/services/auth/auth.service';
import { CentralAvisosComponent } from '@app/features/avisos/components/central-avisos/central-avisos.component';
import { NotificacoesCelularService } from '@app/features/salao/notificacoes-celular/services/notificacoes-celular.service';
import { AuthenticatedLayoutComponent } from './authenticated-layout.component';

describe('AuthenticatedLayoutComponent', () => {
  const isAuthenticated = signal(true);
  let soltarAparelhoDeOutraConta: jasmine.Spy;

  beforeEach(() => {
    isAuthenticated.set(true);
    soltarAparelhoDeOutraConta = jasmine
      .createSpy('soltarAparelhoDeOutraConta')
      .and.resolveTo();
  });

  async function sairRespondendo(role: string) {
    const logout = jasmine.createSpy('logout').and.resolveTo();
    const alerta = {
      present: () => Promise.resolve(),
      onDidDismiss: () => Promise.resolve({ role }),
    };

    await TestBed.configureTestingModule({
      imports: [AuthenticatedLayoutComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { logout, isAuthenticated } },
        {
          provide: NotificacoesCelularService,
          useValue: { soltarAparelhoDeOutraConta },
        },
        {
          provide: AlertController,
          useValue: { create: () => Promise.resolve(alerta) },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AuthenticatedLayoutComponent);
    await fixture.componentInstance.sair();

    return { logout, saindo: fixture.componentInstance.saindo() };
  }

  it('encerra a sessao depois de confirmar', async () => {
    const { logout, saindo } = await sairRespondendo('confirm');

    expect(logout).toHaveBeenCalledOnceWith();
    expect(saindo).toBeFalse();
  });

  it('mantem a sessao quando a saida e cancelada', async () => {
    const { logout } = await sairRespondendo('cancel');

    expect(logout).not.toHaveBeenCalled();
  });

  it('abre as notificacoes no celular pela central de avisos', async () => {
    await sairRespondendo('cancel');
    const navigateRoot = spyOn(
      TestBed.inject(NavController),
      'navigateRoot',
    ).and.resolveTo(true);
    const fixture = TestBed.createComponent(AuthenticatedLayoutComponent);
    fixture.detectChanges();

    fixture.debugElement
      .query(By.directive(CentralAvisosComponent))
      .componentInstance.configurarCelular.emit();

    expect(navigateRoot).toHaveBeenCalledOnceWith('/painel/notificacoes');
    fixture.destroy();
  });

  it('confere o dono do aparelho ao entrar e ao trocar de conta', async () => {
    await sairRespondendo('cancel');
    soltarAparelhoDeOutraConta.calls.reset();
    const fixture = TestBed.createComponent(AuthenticatedLayoutComponent);
    fixture.detectChanges();
    expect(soltarAparelhoDeOutraConta).toHaveBeenCalledTimes(1);

    isAuthenticated.set(false);
    fixture.detectChanges();
    expect(soltarAparelhoDeOutraConta).toHaveBeenCalledTimes(1);

    isAuthenticated.set(true);
    fixture.detectChanges();
    expect(soltarAparelhoDeOutraConta).toHaveBeenCalledTimes(2);
    fixture.destroy();
  });
});
