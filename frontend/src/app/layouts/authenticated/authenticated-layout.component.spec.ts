import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AlertController } from '@ionic/angular/standalone';
import { AuthService } from '@app/core/services/auth/auth.service';
import { AuthenticatedLayoutComponent } from './authenticated-layout.component';

describe('AuthenticatedLayoutComponent', () => {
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
        { provide: AuthService, useValue: { logout } },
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
});
