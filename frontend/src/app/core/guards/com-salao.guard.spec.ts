import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { comSalaoGuard } from './com-salao.guard';
import { ContaService } from '@app/features/auth/services/conta.service';
import { ApiError } from '@app/core/errors/api-error';

describe('comSalaoGuard', () => {
  let contaServiceMock: { consultarAtual: jasmine.Spy };
  let routerMock: { createUrlTree: jasmine.Spy };

  beforeEach(() => {
    contaServiceMock = {
      consultarAtual: jasmine.createSpy('consultarAtual'),
    };
    routerMock = {
      createUrlTree: jasmine.createSpy('createUrlTree').and.callFake(
        (commands: string[]) =>
          ({
            toString: () => commands.join('/'),
          }) as unknown as UrlTree,
      ),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: ContaService, useValue: contaServiceMock },
        { provide: Router, useValue: routerMock },
      ],
    });
  });

  it('permite acesso quando usuario possui salao', async () => {
    contaServiceMock.consultarAtual.and.resolveTo({
      id: '00000000-0000-4000-8000-000000000001',
      estado: 'com-salao',
    });

    const resultado = await TestBed.runInInjectionContext(() =>
      comSalaoGuard({} as never, {} as never),
    );

    expect(resultado).toBe(true);
  });

  it('redireciona para /onboarding quando usuario nao possui salao', async () => {
    contaServiceMock.consultarAtual.and.resolveTo({
      id: '00000000-0000-4000-8000-000000000001',
      estado: 'sem-salao',
    });

    const resultado = await TestBed.runInInjectionContext(() =>
      comSalaoGuard({} as never, {} as never),
    );

    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/onboarding']);
    expect(resultado).toBe(
      routerMock.createUrlTree.calls.mostRecent().returnValue,
    );
  });

  it('redireciona para /concluir-cadastro quando conta nao foi materializada (404)', async () => {
    contaServiceMock.consultarAtual.and.rejectWith(
      new ApiError('Não encontrado.', 404, null),
    );

    const resultado = await TestBed.runInInjectionContext(() =>
      comSalaoGuard({} as never, {} as never),
    );

    expect(routerMock.createUrlTree).toHaveBeenCalledWith([
      '/concluir-cadastro',
    ]);
  });

  it('guarda o destino quando nao consegue consultar a conta', async () => {
    contaServiceMock.consultarAtual.and.rejectWith(
      new ApiError('Falha temporária.', 503, null),
    );

    await TestBed.runInInjectionContext(() =>
      comSalaoGuard({} as never, { url: '/painel/agenda/abc' } as never),
    );

    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/painel/agenda/abc' },
    });
  });
});
