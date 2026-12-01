import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { WritableSignal, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { ApiError } from '@app/core/errors/api-error';
import { AuthService } from '@app/core/services/auth/auth.service';
import { ContaService } from '@app/features/auth/services/conta.service';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  let component: LoginPage;
  let fixture: ComponentFixture<LoginPage>;
  let isAuthenticated: WritableSignal<boolean>;
  let montarLogin: jasmine.Spy;
  let desmontarLogin: jasmine.Spy;
  let logout: jasmine.Spy;
  let consultarAtual: jasmine.Spy;

  beforeEach(async () => {
    isAuthenticated = signal(false);
    montarLogin = jasmine.createSpy('montarLogin').and.returnValue(true);
    desmontarLogin = jasmine.createSpy('desmontarLogin');
    logout = jasmine.createSpy('logout').and.callFake(async () => {
      isAuthenticated.set(false);
    });
    consultarAtual = jasmine
      .createSpy('consultarAtual')
      .and.resolveTo({ estado: 'ativo' });

    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated,
            montarLogin,
            desmontarLogin,
            logout,
          },
        },
        {
          provide: ContaService,
          useValue: {
            consultarAtual,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('creates and mounts Clerk SignIn when unauthenticated', () => {
    expect(component).toBeTruthy();
    expect(montarLogin).toHaveBeenCalledTimes(1);

    fixture.destroy();
    expect(desmontarLogin).toHaveBeenCalledTimes(1);
  });

  it('exibe opcoes de tentar novamente e sair quando falha ao consultar conta', async () => {
    consultarAtual.and.rejectWith(
      new ApiError('Falha temporaria no servidor.', 500, null),
    );

    isAuthenticated.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.erroConsultaConta()).toBeTrue();
    expect(component.errorMessage()).toBe('Falha temporaria no servidor.');
    expect(fixture.nativeElement.textContent).toContain('Tentar novamente');
    expect(fixture.nativeElement.textContent).toContain('Sair');

    consultarAtual.and.resolveTo({ estado: 'ativo' });
    await component.tentarNovamente();
    expect(consultarAtual).toHaveBeenCalledTimes(2);

    await component.sair();
    expect(logout).toHaveBeenCalledWith({ redirecionarParaLogin: false });
    expect(montarLogin).toHaveBeenCalledTimes(2);
  });
});
