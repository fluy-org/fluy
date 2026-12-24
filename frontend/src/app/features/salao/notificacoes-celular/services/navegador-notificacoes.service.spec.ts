import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { SwPush } from '@angular/service-worker';
import {
  INTERVALO_PERMISSAO_MS,
  LIMITE_PREPARO_APARELHO_MS,
} from '@app/features/salao/notificacoes-celular/notificacoes-celular-data';
import { NavegadorNotificacoesService } from './navegador-notificacoes.service';

describe('NavegadorNotificacoesService', () => {
  function criar(isEnabled?: boolean): NavegadorNotificacoesService {
    TestBed.configureTestingModule({
      providers:
        isEnabled === undefined
          ? []
          : [{ provide: SwPush, useValue: { isEnabled } }],
    });
    return TestBed.inject(NavegadorNotificacoesService);
  }

  function simularNavegador(userAgent: string, toques: number): void {
    spyOnProperty(navigator, 'userAgent').and.returnValue(userAgent);
    spyOnProperty(navigator, 'maxTouchPoints').and.returnValue(toques);
  }

  it('fica desligado sem o service worker do app', () => {
    expect(criar().estaLigado()).toBeFalse();
  });

  it('acompanha o service worker do app', () => {
    expect(criar(true).estaLigado()).toBeTrue();
  });

  it('reconhece o iPhone', () => {
    simularNavegador('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', 5);
    expect(criar().ehIphoneOuIpad()).toBeTrue();
  });

  it('reconhece o iPad que se identifica como Mac', () => {
    simularNavegador('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5);
    expect(criar().ehIphoneOuIpad()).toBeTrue();
  });

  it('nao confunde um Mac com iPad', () => {
    simularNavegador('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0);
    expect(criar().ehIphoneOuIpad()).toBeFalse();
  });

  it('segue quando a permissao e liberada fora da pergunta', fakeAsync(() => {
    const service = criar(true);
    const permissao = spyOn(service, 'permissao').and.returnValue('default');
    spyOn(Notification, 'requestPermission').and.returnValue(
      new Promise(() => undefined),
    );
    let resposta: NotificationPermission | undefined;
    void service.pedirPermissao().then((valor) => (resposta = valor));

    tick(INTERVALO_PERMISSAO_MS);
    expect(resposta).toBeUndefined();
    permissao.and.returnValue('granted');
    tick(INTERVALO_PERMISSAO_MS);
    expect(resposta).toBe('granted');
  }));

  it('devolve a resposta da pergunta', fakeAsync(() => {
    const service = criar(true);
    spyOn(service, 'permissao').and.returnValue('default');
    spyOn(Notification, 'requestPermission').and.resolveTo('default');
    let resposta: NotificationPermission | undefined;
    void service.pedirPermissao().then((valor) => (resposta = valor));

    tick();
    expect(resposta).toBe('default');
  }));

  it('desiste quando o registro nao fica pronto', fakeAsync(() => {
    const service = criar(true);
    spyOn(service, 'obterRegistro').and.returnValue(
      new Promise(() => undefined),
    );
    let registro: ServiceWorkerRegistration | null | undefined;
    void service.prepararRegistro().then((valor) => (registro = valor));

    tick(LIMITE_PREPARO_APARELHO_MS - 1);
    expect(registro).toBeUndefined();
    tick(1);
    expect(registro).toBeNull();
  }));

  it('devolve vazio quando o registro falha', async () => {
    const service = criar(true);
    spyOn(service, 'obterRegistro').and.rejectWith(new Error('Falhou.'));

    await expectAsync(service.prepararRegistro()).toBeResolvedTo(null);
  });

  describe('registro do service worker', () => {
    const registro = {} as ServiceWorkerRegistration;
    let register: jasmine.Spy;

    function simularRegistro(atual?: ServiceWorkerRegistration): void {
      register = jasmine.createSpy('register').and.resolveTo(registro);
      spyOnProperty(navigator, 'serviceWorker').and.returnValue({
        getRegistration: () => Promise.resolve(atual),
        register,
        ready: Promise.resolve(registro),
      } as unknown as ServiceWorkerContainer);
    }

    it('registra o arquivo do app quando ainda nao ha registro', async () => {
      const service = criar(true);
      simularRegistro();

      await expectAsync(service.prepararRegistro()).toBeResolvedTo(registro);
      expect(register).toHaveBeenCalledOnceWith('ngsw-worker.js');
    });

    it('nao registra de novo', async () => {
      const service = criar(true);
      simularRegistro(registro);

      await expectAsync(service.prepararRegistro()).toBeResolvedTo(registro);
      expect(register).not.toHaveBeenCalled();
    });
  });

  it('tem suporte quando o navegador oferece tudo', () => {
    expect(criar().temSuporte()).toBeTrue();
  });

  it('nao tem suporte sem o envio de notificacoes', () => {
    const descritor = Object.getOwnPropertyDescriptor(window, 'PushManager');
    Reflect.deleteProperty(window, 'PushManager');

    try {
      expect(criar().temSuporte()).toBeFalse();
    } finally {
      if (descritor) {
        Object.defineProperty(window, 'PushManager', descritor);
      }
    }
  });

  for (const instalado of [true, false]) {
    it(`${instalado ? 'reconhece' : 'nao supoe'} o app instalado`, () => {
      const matchMedia = spyOn(window, 'matchMedia').and.returnValue({
        matches: instalado,
      } as MediaQueryList);

      expect(criar().estaInstalado()).toBe(instalado);
      expect(matchMedia).toHaveBeenCalledWith('(display-mode: standalone)');
    });
  }
});
