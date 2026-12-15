import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { semSalaoGuard } from './sem-salao.guard';
import { ContaService } from '@app/features/auth/services/conta.service';
import { ApiError } from '@app/core/errors/api-error';

describe('semSalaoGuard', () => {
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

  it('permite acesso ao onboarding quando usuario nao possui salao', async () => {
    contaServiceMock.consultarAtual.and.resolveTo({
      id: '00000000-0000-4000-8000-000000000001',
      estado: 'sem-salao',
    });

    const resultado = await TestBed.runInInjectionContext(() =>
      semSalaoGuard({} as never, {} as never),
    );

    expect(resultado).toBe(true);
  });

  it('redireciona para /painel/agenda quando usuario ja possui salao', async () => {
    contaServiceMock.consultarAtual.and.resolveTo({
      id: '00000000-0000-4000-8000-000000000001',
      estado: 'com-salao',
    });

    const resultado = await TestBed.runInInjectionContext(() =>
      semSalaoGuard({} as never, {} as never),
    );

    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/painel/agenda']);
    expect(resultado).toBe(
      routerMock.createUrlTree.calls.mostRecent().returnValue,
    );
  });

  it('redireciona para /concluir-cadastro quando conta nao foi materializada (404)', async () => {
    contaServiceMock.consultarAtual.and.rejectWith(
      new ApiError('Não encontrado.', 404, null),
    );

    const resultado = await TestBed.runInInjectionContext(() =>
      semSalaoGuard({} as never, {} as never),
    );

    expect(routerMock.createUrlTree).toHaveBeenCalledWith([
      '/concluir-cadastro',
    ]);
  });
});
