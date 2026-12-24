import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { ContaService } from '@app/features/auth/services/conta.service';
import { NotificacoesCelularService } from '@app/features/salao/notificacoes-celular/services/notificacoes-celular.service';

describe('AuthService - cadastro por convite', () => {
  let service: AuthService;
  let create: jasmine.Spy;
  let update: jasmine.Spy;
  let setActive: jasmine.Spy;
  let signUpResource: {
    emailAddress: string | null;
    create: jasmine.Spy;
    update: jasmine.Spy;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: ContaService, useValue: { limparCache: jasmine.createSpy('limparCache') } },
      { provide: NotificacoesCelularService, useValue: {} },
    ] });
    service = TestBed.inject(AuthService);
    create = jasmine.createSpy('create').and.resolveTo({
      emailAddress: 'Convidada@Example.com',
    });
    update = jasmine.createSpy('update').and.resolveTo({
      emailAddress: 'convidada@example.com',
      status: 'complete',
      createdSessionId: 'sessao_123',
    });
    setActive = jasmine.createSpy('setActive').and.resolveTo();
    signUpResource = {
      emailAddress: 'convidada@example.com',
      create,
      update,
    };
    Object.defineProperty(service, 'clerk', {
      configurable: true,
      value: {
        client: { signUp: signUpResource },
        isSignedIn: true,
        setActive,
      },
    });
  });

  it('inicia o cadastro exclusivamente com a estrategia de ticket', async () => {
    await expectAsync(
      service.prepararCadastroPorConvite('ticket-secreto'),
    ).toBeResolvedTo({ email: 'Convidada@Example.com' });

    expect(create).toHaveBeenCalledOnceWith({
      strategy: 'ticket',
      ticket: 'ticket-secreto',
    });
  });

  it('conclui no recurso iniciado pelo ticket sem aceitar e-mail ou OAuth', async () => {
    await service.prepararCadastroPorConvite('ticket-secreto');
    await service.concluirCadastroPorConvite({
      nome: ' Ana ',
      sobrenome: ' Silva ',
      senha: 'senha-segura-123',
    });

    expect(update).toHaveBeenCalledOnceWith({
      firstName: 'Ana',
      lastName: 'Silva',
      password: 'senha-segura-123',
    });
    expect(setActive).toHaveBeenCalledOnceWith({ session: 'sessao_123' });
  });

  it('impede concluir quando a identidade atual difere do e-mail convidado', async () => {
    await service.prepararCadastroPorConvite('ticket-secreto');
    signUpResource.emailAddress = 'outra@example.com';

    await expectAsync(
      service.concluirCadastroPorConvite({
        nome: 'Outra',
        sobrenome: 'Pessoa',
        senha: 'senha-segura-123',
      }),
    ).toBeRejectedWithError(
      'A identidade do cadastro não corresponde ao e-mail convidado.',
    );
    expect(update).not.toHaveBeenCalled();
    expect(setActive).not.toHaveBeenCalled();
  });

  it('nao ativa sessao se o Clerk devolver outra identidade ao atualizar', async () => {
    await service.prepararCadastroPorConvite('ticket-secreto');
    update.and.resolveTo({
      emailAddress: 'outra@example.com',
      status: 'complete',
      createdSessionId: 'sessao_outra',
    });

    await expectAsync(
      service.concluirCadastroPorConvite({
        nome: 'Ana',
        sobrenome: 'Silva',
        senha: 'senha-segura-123',
      }),
    ).toBeRejected();
    expect(setActive).not.toHaveBeenCalled();
  });

  it('monta e desmonta o login embutido no container informado', () => {
    const mountSignIn = jasmine.createSpy('mountSignIn');
    const unmountSignIn = jasmine.createSpy('unmountSignIn');
    const container = document.createElement('div');

    Object.defineProperty(service, 'clerk', {
      configurable: true,
      value: { mountSignIn, unmountSignIn },
    });

    expect(
      service.montarLogin({ container, returnUrl: '/painel/agenda' }),
    ).toBeTrue();
    expect(mountSignIn).toHaveBeenCalledOnceWith(container, {
      routing: 'hash',
      fallbackRedirectUrl: '/login?returnUrl=%2Fpainel%2Fagenda',
      forceRedirectUrl: '/login?returnUrl=%2Fpainel%2Fagenda',
      signUpUrl: '/convite',
    });

    service.desmontarLogin(container);
    expect(unmountSignIn).toHaveBeenCalledOnceWith(container);
  });
});

describe('AuthService - fim da sessao', () => {
  let service: AuthService;
  let ordem: string[];
  let signOut: jasmine.Spy;
  let navigate: jasmine.Spy;
  let desligarAoSair: jasmine.Spy;

  beforeEach(() => {
    ordem = [];
    desligarAoSair = jasmine.createSpy('desligarAoSair').and.callFake(async () => {
      await Promise.resolve();
      ordem.push('desligar');
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ContaService, useValue: { limparCache: () => undefined } },
        {
          provide: NotificacoesCelularService,
          useValue: {
            desligarAoSair,
            limpar: () => ordem.push('limpar'),
          },
        },
      ],
    });
    service = TestBed.inject(AuthService);
    signOut = jasmine.createSpy('signOut').and.callFake(async () => {
      ordem.push('signOut');
    });
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    Object.defineProperty(service, 'clerk', {
      configurable: true,
      value: { signOut },
    });
  });

  it('desliga as notificacoes do aparelho antes de encerrar a sessao', async () => {
    await service.logout();

    expect(ordem).toEqual(['desligar', 'signOut', 'limpar']);
    expect(navigate).toHaveBeenCalledOnceWith(['/login']);
  });

  it('guarda a tela do painel quando a sessao expira', () => {
    spyOnProperty(TestBed.inject(Router), 'url').and.returnValue(
      '/painel/agenda/abc',
    );

    service.handleUnauthorized();

    expect(navigate).toHaveBeenCalledOnceWith(['/login'], {
      queryParams: { returnUrl: '/painel/agenda/abc' },
    });
  });

  it('nao navega de novo quando ja esta no login', () => {
    spyOnProperty(TestBed.inject(Router), 'url').and.returnValue(
      '/login?returnUrl=%2Fpainel%2Fagenda',
    );

    service.handleUnauthorized();

    expect(navigate).not.toHaveBeenCalled();
  });

  it('guarda a tela que ainda estava abrindo', () => {
    const router = TestBed.inject(Router);
    spyOnProperty(router, 'url').and.returnValue('/');
    Object.defineProperty(router, 'currentNavigation', {
      configurable: true,
      value: () => ({ extractedUrl: router.parseUrl('/painel/agenda/abc') }),
    });

    service.handleUnauthorized();

    expect(navigate).toHaveBeenCalledOnceWith(['/login'], {
      queryParams: { returnUrl: '/painel/agenda/abc' },
    });
  });

  it('uma recusa do servidor durante a saida nao troca de tela', async () => {
    desligarAoSair.and.callFake(async () => service.handleUnauthorized());

    await service.logout({ redirecionarParaLogin: false });

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('volta a tratar a sessao expirada quando a saida falha', async () => {
    signOut.and.rejectWith(new Error('Falhou.'));
    await expectAsync(service.logout()).toBeRejected();

    service.handleUnauthorized();

    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
