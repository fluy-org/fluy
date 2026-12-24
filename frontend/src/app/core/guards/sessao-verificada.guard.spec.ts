import { TestBed } from '@angular/core/testing';
import { AuthService } from '../services/auth/auth.service';
import {
  ehRotaDaCliente,
  sessaoVerificadaGuard,
} from './sessao-verificada.guard';

describe('sessaoVerificadaGuard', () => {
  it('reconhece só as rotas da cliente', () => {
    expect(ehRotaDaCliente('/s/studio-ana')).toBeTrue();
    expect(ehRotaDaCliente('/s/studio-ana/checkout/1')).toBeTrue();
    expect(ehRotaDaCliente('/cliente')).toBeTrue();
    expect(ehRotaDaCliente('/retorno-pagamento')).toBeTrue();
    expect(ehRotaDaCliente('/painel/agenda')).toBeFalse();
    expect(ehRotaDaCliente('/painel/clientes/s/1')).toBeFalse();
    expect(ehRotaDaCliente('/login')).toBeFalse();
  });

  it('segura a rota protegida até a sessão ser verificada', async () => {
    let concluir: () => void = () => undefined;
    const initialize = jasmine
      .createSpy()
      .and.returnValue(new Promise<void>((resolve) => (concluir = resolve)));
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { initialize } }],
    });
    let liberou = false;
    const resultado = TestBed.runInInjectionContext(
      () => sessaoVerificadaGuard({}, []) as Promise<boolean>,
    ).then((valor) => (liberou = valor));

    await Promise.resolve();
    expect(liberou).toBeFalse();

    concluir();
    await resultado;
    expect(liberou).toBeTrue();
  });
});
