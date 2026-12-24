import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  PREFERENCIAS_NOTIFICACAO_PADRAO,
  type PreferenciasNotificacaoResponseDto,
} from '@fluy/schema';
import { ApiError } from '@app/core/errors/api-error';
import type { SituacaoNotificacoes } from '@app/features/salao/notificacoes-celular/contracts';
import { NavegadorNotificacoesService } from '@app/features/salao/notificacoes-celular/services/navegador-notificacoes.service';
import { NotificacoesCelularService } from '@app/features/salao/notificacoes-celular/services/notificacoes-celular.service';
import { ToastService } from '@app/shared/services/toast.service';
import { NotificacoesCelularPage } from './notificacoes-celular.page';

describe('NotificacoesCelularPage', () => {
  let fixture: ComponentFixture<NotificacoesCelularPage>;
  let page: NotificacoesCelularPage;
  let ehIphoneOuIpad: boolean;
  let ehAndroid: boolean;
  let estaInstalado: boolean;
  let permissaoMudou: jasmine.Spy;
  const situacao = signal<SituacaoNotificacoes | null>(null);
  const preferencias = signal<PreferenciasNotificacaoResponseDto | null>(null);
  const salvandoPreferencias = signal(false);
  let service: jasmine.SpyObj<
    Pick<
      NotificacoesCelularService,
      'carregar' | 'ativar' | 'desativar' | 'updatePreferencias'
    >
  >;
  let toast: jasmine.SpyObj<Pick<ToastService, 'sucesso' | 'erro' | 'info'>>;

  beforeEach(() => {
    situacao.set(null);
    preferencias.set({ ...PREFERENCIAS_NOTIFICACAO_PADRAO });
    salvandoPreferencias.set(false);
    ehIphoneOuIpad = false;
    ehAndroid = false;
    estaInstalado = false;
    permissaoMudou = jasmine
      .createSpy('permissaoMudou')
      .and.returnValue(false);
    service = jasmine.createSpyObj([
      'carregar',
      'ativar',
      'desativar',
      'updatePreferencias',
    ]);
    service.carregar.and.resolveTo();
    toast = jasmine.createSpyObj(['sucesso', 'erro', 'info']);

    TestBed.configureTestingModule({
      imports: [NotificacoesCelularPage],
      providers: [
        provideRouter([]),
        {
          provide: NotificacoesCelularService,
          useValue: {
            ...service,
            permissaoMudou,
            situacao,
            preferencias,
            salvandoPreferencias,
          },
        },
        {
          provide: NavegadorNotificacoesService,
          useValue: {
            ehIphoneOuIpad: () => ehIphoneOuIpad,
            ehAndroid: () => ehAndroid,
            estaInstalado: () => estaInstalado,
          },
        },
        { provide: ToastService, useValue: toast },
      ],
    });
  });

  async function abrir(inicial: SituacaoNotificacoes | null): Promise<void> {
    situacao.set(inicial);
    fixture = TestBed.createComponent(NotificacoesCelularPage);
    page = fixture.componentInstance;
    await page.carregar();
    fixture.detectChanges();
  }

  function texto(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function opcoes(): Element | null {
    return fixture.nativeElement.querySelector('app-opcoes-notificacao');
  }

  for (const inicial of ['desativado', 'ativo'] as const) {
    it(`ensina a instalar no Android e no iPhone quando ${inicial}`, async () => {
      await abrir(inicial);

      expect(texto()).toContain('Instale o Fluy no celular');
      expect(texto()).toContain('Adicionar à tela inicial');
      expect(texto()).toContain('Adicionar à Tela de Início');
    });
  }

  it('no Android mostra so os passos do Android', async () => {
    ehAndroid = true;
    await abrir('desativado');

    expect(texto()).toContain('Adicionar à tela inicial');
    expect(texto()).not.toContain('Adicionar à Tela de Início');
  });

  it('nao ensina a instalar quem ja abriu pelo icone', async () => {
    estaInstalado = true;
    await abrir('ativo');

    expect(texto()).not.toContain('Instale o Fluy no celular');
  });

  it('mostra que esta carregando e nao pede permissao ao abrir', () => {
    service.carregar.and.returnValue(new Promise(() => undefined));
    fixture = TestBed.createComponent(NotificacoesCelularPage);
    fixture.componentInstance.ionViewWillEnter();
    fixture.detectChanges();

    expect(texto()).toContain('Verificando este aparelho');
    expect(service.ativar).not.toHaveBeenCalled();
  });

  it('mostra o erro e deixa tentar de novo', async () => {
    service.carregar.and.rejectWith(new ApiError('Sem conexão.', 0, null));
    await abrir(null);
    expect(texto()).toContain('Sem conexão.');

    service.carregar.and.resolveTo();
    situacao.set('desativado');
    await page.carregar();
    fixture.detectChanges();
    expect(texto()).toContain('Ativar notificações');
  });

  const textos: [SituacaoNotificacoes, string][] = [
    ['desativado', 'Ativar notificações'],
    ['ativo', 'Desativar neste aparelho'],
    ['negado', 'Informações do app'],
    ['sem-suporte', 'Este navegador não recebe notificações'],
    ['iphone-sem-instalar', 'Adicionar à Tela de Início'],
    ['indisponivel', 'Ainda não disponível'],
    ['nao-pronto', 'Tentar novamente'],
  ];

  for (const [valor, esperado] of textos) {
    it(`orienta a pessoa na situacao ${valor}`, async () => {
      await abrir(valor);

      expect(texto()).toContain(esperado);
      expect(opcoes() !== null).toBe(valor === 'ativo');
    });
  }

  it('explica como liberar no iPhone', async () => {
    ehIphoneOuIpad = true;
    await abrir('negado');

    expect(texto()).toContain('Ajustes');
    expect(texto()).not.toContain('No Android');
  });

  it('confirma a ativacao', async () => {
    await abrir('desativado');
    service.ativar.and.resolveTo('ativo');

    await page.ativar();

    expect(toast.sucesso).toHaveBeenCalledTimes(1);
    expect(page.processando()).toBeFalse();
  });

  it('trata o pedido fechado sem resposta como orientacao, nao erro', async () => {
    await abrir('desativado');
    service.ativar.and.resolveTo('sem-resposta');

    await page.ativar();

    expect(toast.info).toHaveBeenCalledTimes(1);
    expect(toast.erro).not.toHaveBeenCalled();
  });

  it('avisa quando a ativacao falha', async () => {
    await abrir('desativado');
    service.ativar.and.rejectWith(new ApiError('Servidor fora.', 500, null));

    await page.ativar();

    expect(toast.erro).toHaveBeenCalledOnceWith('Servidor fora.');
    expect(page.processando()).toBeFalse();
  });

  it('confirma e avisa falha ao desativar', async () => {
    await abrir('ativo');
    service.desativar.and.resolveTo();
    await page.desativar();
    expect(toast.sucesso).toHaveBeenCalledTimes(1);

    service.desativar.and.rejectWith(new Error('Falhou.'));
    await page.desativar();
    expect(toast.erro).toHaveBeenCalledTimes(1);
  });

  it('salva a opcao tocada', async () => {
    await abrir('ativo');
    service.updatePreferencias.and.resolveTo(true);

    opcoes()
      ?.querySelector('ion-toggle')
      ?.dispatchEvent(
        new CustomEvent('ionChange', { detail: { checked: false } }),
      );
    await fixture.whenStable();

    expect(service.updatePreferencias).toHaveBeenCalledOnceWith({
      novos_agendamentos: false,
    });
    expect(toast.sucesso).toHaveBeenCalledTimes(1);
  });

  it('avisa quando a opcao nao foi salva', async () => {
    await abrir('ativo');
    service.updatePreferencias.and.rejectWith(new Error('Falhou.'));

    await page.alterarPreferencias({ cancelamentos: false });

    expect(toast.erro).toHaveBeenCalledTimes(1);
  });

  it('confirma uma vez so quando ainda ha mudancas sendo salvas', async () => {
    await abrir('ativo');
    service.updatePreferencias.and.resolveTo(true);
    salvandoPreferencias.set(true);
    await page.alterarPreferencias({ cancelamentos: false });
    expect(toast.sucesso).not.toHaveBeenCalled();

    salvandoPreferencias.set(false);
    await page.alterarPreferencias({ lembretes_do_dia: false });
    expect(toast.sucesso).toHaveBeenCalledTimes(1);
  });

  it('mostra a antecedencia so com o proximo atendimento ligado', async () => {
    await abrir('ativo');
    expect(opcoes()?.querySelector('ion-select')).not.toBeNull();

    preferencias.update(
      (atuais) => atuais && { ...atuais, proximo_atendimento: false },
    );
    fixture.detectChanges();
    expect(opcoes()?.querySelector('ion-select')).toBeNull();
  });

  it('nao confirma quando a opcao nao chegou a ser salva', async () => {
    await abrir('ativo');
    service.updatePreferencias.and.resolveTo(false);

    await page.alterarPreferencias({ cancelamentos: false });

    expect(toast.sucesso).not.toHaveBeenCalled();
  });

  describe('ao voltar ao app', () => {
    async function voltar(input: { mudou: boolean; oculto: boolean }) {
      await abrir('ativo');
      service.carregar.calls.reset();
      permissaoMudou.and.returnValue(input.mudou);
      spyOnProperty(document, 'hidden').and.returnValue(input.oculto);

      document.dispatchEvent(new Event('visibilitychange'));
    }

    it('confere de novo quando a permissao mudou', async () => {
      await voltar({ mudou: true, oculto: false });
      expect(service.carregar).toHaveBeenCalledTimes(1);
    });

    it('nao consulta quando nada mudou', async () => {
      await voltar({ mudou: false, oculto: false });
      expect(service.carregar).not.toHaveBeenCalled();
    });

    it('nao consulta ao sair do app', async () => {
      await voltar({ mudou: true, oculto: true });
      expect(service.carregar).not.toHaveBeenCalled();
    });
  });

  describe('verificar novamente', () => {
    async function verificar(): Promise<void> {
      document.body.appendChild(fixture.nativeElement);
      const verificacao = page.verificarNovamente();
      fixture.detectChanges();
      await verificacao;
      fixture.detectChanges();
      await fixture.whenStable();
    }

    function titulo(): Element | null {
      return fixture.nativeElement.querySelector('h2');
    }

    it('avisa que continua bloqueado e devolve o foco', async () => {
      await abrir('negado');
      await verificar();

      expect(toast.info).toHaveBeenCalledTimes(1);
      expect(titulo()).not.toBeNull();
      expect(document.activeElement).toBe(titulo());
    });

    it('nao avisa quando a situacao mudou', async () => {
      await abrir('nao-pronto');
      service.carregar.and.callFake(async () => situacao.set('desativado'));
      await verificar();

      expect(toast.info).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(titulo());
    });

    it('avisa e foca a mensagem quando o erro continua', async () => {
      service.carregar.and.rejectWith(new ApiError('Sem conexão.', 0, null));
      await abrir(null);
      await verificar();

      expect(toast.info).toHaveBeenCalledTimes(1);
      expect(document.activeElement?.textContent).toContain('Sem conexão.');
    });
  });
});
