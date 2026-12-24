import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import {
  PREFERENCIAS_NOTIFICACAO_PADRAO,
  type NotificacaoCelularResponseDto,
} from '@fluy/schema';
import { ContaService } from '@app/features/auth/services/conta.service';
import { AtivacaoAparelhoService } from './ativacao-aparelho.service';
import { NavegadorNotificacoesService } from './navegador-notificacoes.service';
import { NotificacoesCelularService } from './notificacoes-celular.service';

const ENDERECO = 'https://fcm.googleapis.com/fcm/send/aparelho';
const CHAVE = 'AQID';
const BYTES_CHAVE = new Uint8Array([1, 2, 3]);
const RAIZ = '/notificacoes-celular';

function criarInscricao(bytes = BYTES_CHAVE) {
  return {
    endpoint: ENDERECO,
    options: { applicationServerKey: bytes.buffer },
    toJSON: () => ({ keys: { p256dh: 'chave-p256dh', auth: 'chave-auth' } }),
    unsubscribe: jasmine
      .createSpy('unsubscribe')
      .and.callFake(() => Promise.resolve(true)),
  };
}

describe('NotificacoesCelularService', () => {
  let service: NotificacoesCelularService;
  let http: HttpTestingController;
  let ativacaoAparelho: AtivacaoAparelhoService;
  let consultarConta: jasmine.Spy;
  let inscricaoAtual: ReturnType<typeof criarInscricao> | null;
  let subscribe: jasmine.Spy;
  let navegador: Record<
    | 'estaLigado'
    | 'temSuporte'
    | 'ehIphoneOuIpad'
    | 'estaInstalado'
    | 'permissao'
    | 'pedirPermissao'
    | 'obterRegistro'
    | 'prepararRegistro',
    jasmine.Spy
  >;

  beforeEach(() => {
    inscricaoAtual = null;
    subscribe = jasmine
      .createSpy('subscribe')
      .and.callFake(() => Promise.resolve(criarInscricao()));
    const registro = {
      pushManager: {
        getSubscription: () => Promise.resolve(inscricaoAtual),
        subscribe,
      },
    };
    const espiao = (valor: unknown) =>
      jasmine.createSpy().and.callFake(() => valor);

    navegador = {
      estaLigado: espiao(true),
      temSuporte: espiao(true),
      ehIphoneOuIpad: espiao(false),
      estaInstalado: espiao(false),
      permissao: espiao('default'),
      pedirPermissao: espiao(Promise.resolve('granted')),
      obterRegistro: jasmine
        .createSpy()
        .and.callFake(() => Promise.resolve(registro)),
      prepararRegistro: jasmine
        .createSpy()
        .and.callFake(() => Promise.resolve(registro)),
    };

    consultarConta = jasmine
      .createSpy('consultarAtual')
      .and.callFake(() => Promise.resolve({ id: 'usuario-1' }));

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NavegadorNotificacoesService, useValue: navegador },
        {
          provide: ContaService,
          useValue: { consultarAtual: consultarConta },
        },
      ],
    });
    service = TestBed.inject(NotificacoesCelularService);
    http = TestBed.inject(HttpTestingController);
    ativacaoAparelho = TestBed.inject(AtivacaoAparelhoService);
    ativacaoAparelho.esquecer();
  });

  afterEach(() => {
    ativacaoAparelho.esquecer();
    http.verify();
  });

  function esvaziar(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve));
  }

  function responderConsulta(
    dados: Partial<NotificacaoCelularResponseDto> = {},
  ): void {
    http.expectOne(RAIZ).flush({
      chave_publica: CHAVE,
      preferencias: PREFERENCIAS_NOTIFICACAO_PADRAO,
      ...dados,
    });
  }

  async function carregar(
    dados?: Partial<NotificacaoCelularResponseDto>,
  ): Promise<void> {
    const carga = service.carregar();
    responderConsulta(dados);
    await carga;
  }

  async function carregarComAparelho(ativo: boolean): Promise<void> {
    inscricaoAtual = criarInscricao();
    const carga = service.carregar();
    responderConsulta();
    await esvaziar();
    const pedido = http.expectOne(`${RAIZ}/aparelho/situacao`);
    expect(pedido.request.body).toEqual({ endereco: ENDERECO });
    pedido.flush({ ativo });
    await carga;
  }

  describe('situacao', () => {
    it('desativado quando o navegador nao tem inscricao', async () => {
      await carregar();

      expect(service.situacao()).toBe('desativado');
      expect(service.preferencias()).toEqual(PREFERENCIAS_NOTIFICACAO_PADRAO);
      expect(navegador.pedirPermissao).not.toHaveBeenCalled();
    });

    it('ativo quando o servidor confirma que o aparelho e desta conta', async () => {
      await carregarComAparelho(true);

      expect(service.situacao()).toBe('ativo');
    });

    it('desativado quando o aparelho esta em outra conta', async () => {
      await carregarComAparelho(false);

      expect(service.situacao()).toBe('desativado');
      expect(inscricaoAtual?.unsubscribe).toHaveBeenCalledTimes(1);
    });

    it('desativado quando a chave do servidor mudou', async () => {
      inscricaoAtual = criarInscricao(new Uint8Array([9, 9, 9]));

      await carregar();

      expect(service.situacao()).toBe('desativado');
    });

    it('indisponivel quando o servidor nao tem as chaves', async () => {
      await carregar({ chave_publica: null });

      expect(service.situacao()).toBe('indisponivel');
    });

    it('indisponivel quando o app roda sem o servico ligado', async () => {
      navegador.estaLigado.and.returnValue(false);

      await carregar();

      expect(service.situacao()).toBe('indisponivel');
      expect(navegador.prepararRegistro).not.toHaveBeenCalled();
    });

    it('negado quando a permissao esta bloqueada', async () => {
      navegador.permissao.and.returnValue('denied');

      await carregar();

      expect(service.situacao()).toBe('negado');
    });

    it('sem suporte nao consulta o servidor', async () => {
      navegador.temSuporte.and.returnValue(false);

      await service.carregar();

      expect(service.situacao()).toBe('sem-suporte');
    });

    it('iPhone fora da tela de inicio pede para instalar', async () => {
      navegador.ehIphoneOuIpad.and.returnValue(true);
      navegador.temSuporte.and.returnValue(false);

      await carregar();

      expect(service.situacao()).toBe('iphone-sem-instalar');
    });

    it('iPhone instalado e antigo fica sem suporte', async () => {
      navegador.ehIphoneOuIpad.and.returnValue(true);
      navegador.estaInstalado.and.returnValue(true);
      navegador.temSuporte.and.returnValue(false);

      await service.carregar();

      expect(service.situacao()).toBe('sem-suporte');
    });

    it('nao pronto quando o registro nao termina a tempo', async () => {
      navegador.prepararRegistro.and.resolveTo(null);

      await carregar();

      expect(service.situacao()).toBe('nao-pronto');
    });

    it('repassa a falha do servidor', async () => {
      const carga = service.carregar();
      http
        .expectOne(RAIZ)
        .flush(null, { status: 500, statusText: 'Erro interno' });

      await expectAsync(carga).toBeRejected();
      expect(service.situacao()).toBeNull();
    });
  });

  describe('ativar', () => {
    it('pede a permissao antes de qualquer espera', async () => {
      await carregar();
      navegador.pedirPermissao.and.returnValue(new Promise(() => undefined));

      void service.ativar();

      expect(navegador.pedirPermissao).toHaveBeenCalledTimes(1);
    });

    it('inscreve o aparelho e avisa o servidor', async () => {
      await carregar();
      const ativacao = service.ativar();
      await esvaziar();

      expect(subscribe).toHaveBeenCalledOnceWith({
        userVisibleOnly: true,
        applicationServerKey: BYTES_CHAVE,
      });
      const pedido = http.expectOne(`${RAIZ}/aparelho`);
      expect(pedido.request.method).toBe('PUT');
      expect(pedido.request.body).toEqual({
        endereco: ENDERECO,
        chaves: { p256dh: 'chave-p256dh', auth: 'chave-auth' },
      });
      pedido.flush({ ativo: true });

      await expectAsync(ativacao).toBeResolvedTo('ativo');
      expect(service.situacao()).toBe('ativo');
      expect(ativacaoAparelho.buscar()).toEqual({
        usuarioId: 'usuario-1',
        endereco: ENDERECO,
      });
    });

    it('reaproveita a inscricao que ja usa a mesma chave', async () => {
      await carregarComAparelho(true);
      const ativacao = service.ativar();
      await esvaziar();
      http.expectOne(`${RAIZ}/aparelho`).flush({ ativo: true });

      await ativacao;
      expect(subscribe).not.toHaveBeenCalled();
    });

    it('troca a inscricao feita com outra chave', async () => {
      const antiga = criarInscricao(new Uint8Array([9, 9, 9]));
      inscricaoAtual = antiga;
      await carregar();
      const ativacao = service.ativar();
      await esvaziar();
      http.expectOne(`${RAIZ}/aparelho`).flush({ ativo: true });

      await ativacao;
      expect(antiga.unsubscribe).toHaveBeenCalledBefore(subscribe);
      expect(subscribe).toHaveBeenCalledTimes(1);
    });

    it('desfaz a inscricao criada quando o servidor falha', async () => {
      const nova = criarInscricao();
      subscribe.and.resolveTo(nova);
      await carregar();
      const ativacao = service.ativar();
      const resultado = expectAsync(ativacao).toBeRejected();
      await esvaziar();
      http
        .expectOne(`${RAIZ}/aparelho`)
        .flush(null, { status: 500, statusText: 'Erro interno' });

      await resultado;
      expect(nova.unsubscribe).toHaveBeenCalledTimes(1);
      expect(service.situacao()).toBe('desativado');
    });

    it('mostra o bloqueio quando a permissao e negada', async () => {
      await carregar();
      navegador.pedirPermissao.and.resolveTo('denied');

      await expectAsync(service.ativar()).toBeResolvedTo('negado');
      expect(service.situacao()).toBe('negado');
    });

    it('fechar o pedido sem responder nao conta como negado', async () => {
      await carregar();
      navegador.pedirPermissao.and.resolveTo('default');

      await expectAsync(service.ativar()).toBeResolvedTo('sem-resposta');
      expect(service.situacao()).toBe('desativado');
      expect(subscribe).not.toHaveBeenCalled();
    });
  });

  describe('desativar', () => {
    async function desativarComServidor(status: number): Promise<void> {
      const pedido = service.desativar();
      const resultado = pedido.catch(() => undefined);
      await esvaziar();
      http
        .expectOne(`${RAIZ}/aparelho/desativar`)
        .flush(status === 200 ? { ativo: false } : null, {
          status,
          statusText: 'Resposta',
        });
      await resultado;
      return pedido;
    }

    it('desliga no servidor e no navegador', async () => {
      await carregarComAparelho(true);
      await desativarComServidor(200);

      expect(inscricaoAtual?.unsubscribe).toHaveBeenCalledTimes(1);
      expect(service.situacao()).toBe('desativado');
    });

    it('vale mesmo com o servidor falhando, se o navegador cancelou', async () => {
      await carregarComAparelho(true);
      await desativarComServidor(500);

      expect(service.situacao()).toBe('desativado');
    });

    it('continua ativo quando os dois lados falham', async () => {
      await carregarComAparelho(true);
      inscricaoAtual?.unsubscribe.and.resolveTo(false);

      await expectAsync(desativarComServidor(500)).toBeRejected();
      expect(service.situacao()).toBe('ativo');
    });
  });

  describe('preferencias', () => {
    const URL_PREFERENCIAS = `${RAIZ}/preferencias`;

    it('mostra a escolha na hora e fica com a resposta do servidor', async () => {
      await carregar();
      const envio = service.updatePreferencias({ cancelamentos: false });

      expect(service.preferencias()?.cancelamentos).toBeFalse();
      expect(service.salvandoPreferencias()).toBeTrue();
      await esvaziar();
      const pedido = http.expectOne(URL_PREFERENCIAS);
      expect(pedido.request.body).toEqual({ cancelamentos: false });
      pedido.flush({
        ...PREFERENCIAS_NOTIFICACAO_PADRAO,
        cancelamentos: false,
      });

      await expectAsync(envio).toBeResolvedTo(true);
      expect(service.preferencias()?.cancelamentos).toBeFalse();
      expect(service.salvandoPreferencias()).toBeFalse();
    });

    it('volta ao valor anterior quando falha', async () => {
      await carregar();
      const envio = expectAsync(
        service.updatePreferencias({ cancelamentos: false }),
      ).toBeRejected();
      await esvaziar();
      http
        .expectOne(URL_PREFERENCIAS)
        .flush(null, { status: 500, statusText: 'Erro interno' });

      await envio;
      expect(service.preferencias()?.cancelamentos).toBeTrue();
    });

    it('envia mudancas seguidas uma por vez, sem perder nenhuma', async () => {
      await carregar();
      const primeira = expectAsync(
        service.updatePreferencias({ cancelamentos: false }),
      ).toBeRejected();
      const segunda = service.updatePreferencias({ antecedencia_min: 60 });
      await esvaziar();

      http
        .expectOne(URL_PREFERENCIAS)
        .flush(null, { status: 500, statusText: 'Erro interno' });
      await primeira;
      expect(service.preferencias()?.cancelamentos).toBeTrue();
      expect(service.preferencias()?.antecedencia_min).toBe(60);

      await esvaziar();
      http
        .expectOne(URL_PREFERENCIAS)
        .flush({ ...PREFERENCIAS_NOTIFICACAO_PADRAO, antecedencia_min: 60 });
      await segunda;
      expect(service.preferencias()?.antecedencia_min).toBe(60);
    });

    it('consulta mais antiga nao desfaz uma mudanca', async () => {
      await carregar();
      const carga = service.carregar();
      const consulta = http.expectOne(RAIZ);
      const envio = service.updatePreferencias({ cancelamentos: false });
      await esvaziar();
      http.expectOne(URL_PREFERENCIAS).flush({
        ...PREFERENCIAS_NOTIFICACAO_PADRAO,
        cancelamentos: false,
      });
      await envio;

      consulta.flush({
        chave_publica: CHAVE,
        preferencias: PREFERENCIAS_NOTIFICACAO_PADRAO,
      });
      await carga;
      expect(service.preferencias()?.cancelamentos).toBeFalse();
    });

    it('descarta a resposta que chega depois de sair da conta', async () => {
      await carregar();
      const envio = service.updatePreferencias({ cancelamentos: false });
      await esvaziar();
      service.limpar();
      http
        .expectOne(URL_PREFERENCIAS)
        .flush({ ...PREFERENCIAS_NOTIFICACAO_PADRAO, cancelamentos: false });

      await expectAsync(envio).toBeResolvedTo(false);
      expect(service.preferencias()).toBeNull();
    });
  });

  describe('aparelho de outra conta', () => {
    const URL_SITUACAO = `${RAIZ}/aparelho/situacao`;

    async function conferir() {
      inscricaoAtual = criarInscricao();
      const inscricao = inscricaoAtual;
      const conferencia = service.conferirAparelho();
      await esvaziar();

      return {
        inscricao,
        conferencia,
        pedido: http.expectOne(URL_SITUACAO),
      };
    }

    it('cancela a inscricao que ficou da conta anterior', async () => {
      const { inscricao, conferencia, pedido } = await conferir();
      pedido.flush({ ativo: false });
      await conferencia;

      expect(inscricao.unsubscribe).toHaveBeenCalledTimes(1);
    });

    it('mantem a inscricao desta conta', async () => {
      const { inscricao, conferencia, pedido } = await conferir();
      pedido.flush({ ativo: true });
      await conferencia;

      expect(inscricao.unsubscribe).not.toHaveBeenCalled();
    });

    for (const status of [401, 500]) {
      it(`nao cancela nem falha com erro ${status}`, async () => {
        const { inscricao, conferencia, pedido } = await conferir();
        pedido.flush(null, { status, statusText: 'Erro' });

        await expectAsync(conferencia).toBeResolved();
        expect(inscricao.unsubscribe).not.toHaveBeenCalled();
      });
    }

    it('nao cancela nem falha sem internet', async () => {
      const { inscricao, conferencia, pedido } = await conferir();
      pedido.error(new ProgressEvent('error'));

      await expectAsync(conferencia).toBeResolved();
      expect(inscricao.unsubscribe).not.toHaveBeenCalled();
    });

    it('nao consulta sem inscricao ou com o servico desligado', async () => {
      await service.conferirAparelho();
      navegador.estaLigado.and.returnValue(false);
      inscricaoAtual = criarInscricao();
      await service.conferirAparelho();

      http.expectNone(URL_SITUACAO);
      expect(inscricaoAtual.unsubscribe).not.toHaveBeenCalled();
    });

    it('ignora a resposta que chega durante uma ativacao', async () => {
      await carregar();
      const { inscricao, conferencia, pedido } = await conferir();
      const ativacao = service.ativar();
      await esvaziar();
      const cadastro = http.expectOne(`${RAIZ}/aparelho`);

      pedido.flush({ ativo: false });
      await conferencia;
      expect(inscricao.unsubscribe).not.toHaveBeenCalled();

      cadastro.flush({ ativo: true });
      await expectAsync(ativacao).toBeResolvedTo('ativo');
    });

    it('ignora a consulta feita antes de uma ativacao ja concluida', async () => {
      await carregar();
      const { inscricao, conferencia, pedido } = await conferir();
      const ativacao = service.ativar();
      await esvaziar();
      http.expectOne(`${RAIZ}/aparelho`).flush({ ativo: true });
      await ativacao;

      pedido.flush({ ativo: false });
      await conferencia;
      expect(inscricao.unsubscribe).not.toHaveBeenCalled();
    });

    it('ignora a resposta que chega depois de sair da conta', async () => {
      const { inscricao, conferencia, pedido } = await conferir();
      service.limpar();
      pedido.flush({ ativo: false });
      await conferencia;

      expect(inscricao.unsubscribe).not.toHaveBeenCalled();
    });

    it('a ativacao espera o cancelamento e cria outra inscricao', async () => {
      await carregar();
      const { inscricao, conferencia, pedido } = await conferir();
      let concluirCancelamento: () => void = () => undefined;
      inscricao.unsubscribe.and.returnValue(
        new Promise<boolean>((resolve) => {
          concluirCancelamento = () => {
            inscricaoAtual = null;
            resolve(true);
          };
        }),
      );
      pedido.flush({ ativo: false });
      await esvaziar();

      const ativacao = service.ativar();
      await esvaziar();
      expect(subscribe).not.toHaveBeenCalled();

      concluirCancelamento();
      await conferencia;
      await esvaziar();
      expect(subscribe).toHaveBeenCalledTimes(1);
      http.expectOne(`${RAIZ}/aparelho`).flush({ ativo: true });
      await expectAsync(ativacao).toBeResolvedTo('ativo');
    });
  });

  describe('religar sozinho', () => {
    const ENDERECO_ANTIGO = 'https://fcm.googleapis.com/fcm/send/antigo';
    const URL_SITUACAO = `${RAIZ}/aparelho/situacao`;

    beforeEach(() => {
      navegador.permissao.and.returnValue('granted');
      ativacaoAparelho.guardar({
        usuarioId: 'usuario-1',
        endereco: ENDERECO_ANTIGO,
      });
    });

    async function religar(): Promise<void> {
      const conferencia = service.conferirAparelho();
      await esvaziar();
      responderConsulta();
      await esvaziar();
      const pedido = http.expectOne(`${RAIZ}/aparelho`);
      expect(pedido.request.body.endereco).toBe(ENDERECO);
      pedido.flush({ ativo: true });
      await conferencia;
    }

    it('cria outra inscricao quando o navegador perdeu a anterior', async () => {
      await religar();

      expect(subscribe).toHaveBeenCalledTimes(1);
      expect(navegador.pedirPermissao).not.toHaveBeenCalled();
      expect(ativacaoAparelho.buscar()?.endereco).toBe(ENDERECO);
    });

    it('cadastra o endereco que o navegador trocou', async () => {
      inscricaoAtual = criarInscricao();

      await religar();

      expect(subscribe).not.toHaveBeenCalled();
      expect(inscricaoAtual.unsubscribe).not.toHaveBeenCalled();
      expect(ativacaoAparelho.buscar()?.endereco).toBe(ENDERECO);
    });

    it('nunca religa para outra conta', async () => {
      consultarConta.and.resolveTo({ id: 'usuario-2' });

      await service.conferirAparelho();

      expect(subscribe).not.toHaveBeenCalled();
      expect(consultarConta).toHaveBeenCalledOnceWith(true);
      expect(ativacaoAparelho.buscar()).toBeNull();
    });

    it('nao religa sem a permissao', async () => {
      navegador.permissao.and.returnValue('denied');

      await service.conferirAparelho();

      expect(consultarConta).not.toHaveBeenCalled();
      expect(subscribe).not.toHaveBeenCalled();
    });

    it('nao desfaz o desligamento feito pelo servidor', async () => {
      ativacaoAparelho.guardar({ usuarioId: 'usuario-1', endereco: ENDERECO });
      inscricaoAtual = criarInscricao();
      const conferencia = service.conferirAparelho();
      await esvaziar();
      http.expectOne(URL_SITUACAO).flush({ ativo: false });
      await conferencia;

      inscricaoAtual = null;
      await service.conferirAparelho();

      expect(subscribe).not.toHaveBeenCalled();
      expect(ativacaoAparelho.buscar()).toBeNull();
    });

    it('nao religa depois de sair da conta', async () => {
      await service.desligarAoSair();
      await service.conferirAparelho();

      expect(subscribe).not.toHaveBeenCalled();
    });

    it('nao religa depois de desativar', async () => {
      await service.desativar();
      await service.conferirAparelho();

      expect(subscribe).not.toHaveBeenCalled();
    });

    it('tenta de novo na proxima abertura quando o servidor falha', async () => {
      const conferencia = service.conferirAparelho();
      await esvaziar();
      http
        .expectOne(RAIZ)
        .flush(null, { status: 500, statusText: 'Erro interno' });
      await conferencia;

      await religar();

      expect(subscribe).toHaveBeenCalledTimes(1);
    });
  });

  describe('permissaoMudou', () => {
    it('percebe o bloqueio feito fora do app', async () => {
      navegador.permissao.and.returnValue('granted');
      await carregarComAparelho(true);
      expect(service.permissaoMudou()).toBeFalse();

      navegador.permissao.and.returnValue('denied');
      expect(service.permissaoMudou()).toBeTrue();
    });

    it('percebe a liberacao feita fora do app', async () => {
      navegador.permissao.and.returnValue('denied');
      await carregar();
      expect(service.permissaoMudou()).toBeFalse();

      navegador.permissao.and.returnValue('granted');
      expect(service.permissaoMudou()).toBeTrue();
    });

    it('nao olha a permissao quando o navegador nao tem suporte', async () => {
      navegador.temSuporte.and.returnValue(false);
      await service.carregar();
      navegador.permissao.calls.reset();

      expect(service.permissaoMudou()).toBeFalse();
      expect(navegador.permissao).not.toHaveBeenCalled();
    });
  });

  describe('sair da conta', () => {
    it('desliga o aparelho no servidor e no navegador', fakeAsync(() => {
      inscricaoAtual = criarInscricao();
      let concluiu = false;
      void service.desligarAoSair().then(() => (concluiu = true));
      tick();

      http
        .expectOne(`${RAIZ}/aparelho/desativar`)
        .flush({ ativo: false });
      tick();

      expect(inscricaoAtual.unsubscribe).toHaveBeenCalledTimes(1);
      expect(concluiu).toBeTrue();
    }));

    it('nao passa do limite com o servidor lento', fakeAsync(() => {
      inscricaoAtual = criarInscricao();
      let concluiu = false;
      void service.desligarAoSair().then(() => (concluiu = true));
      tick();
      const pedido = http.expectOne(`${RAIZ}/aparelho/desativar`);

      expect(inscricaoAtual.unsubscribe).toHaveBeenCalledTimes(1);
      tick(3_000);
      expect(concluiu).toBeTrue();
      expect(pedido.cancelled).toBeTrue();
    }));

    it('nao passa do limite com o navegador travado', fakeAsync(() => {
      navegador.obterRegistro.and.returnValue(new Promise(() => undefined));
      let concluiu = false;
      void service.desligarAoSair().then(() => (concluiu = true));

      tick(2_999);
      expect(concluiu).toBeFalse();
      tick(1);
      expect(concluiu).toBeTrue();
    }));

    it('nunca falha, mesmo com servidor e navegador falhando', fakeAsync(() => {
      inscricaoAtual = criarInscricao();
      inscricaoAtual.unsubscribe.and.callFake(() =>
        Promise.reject(new Error('Falhou.')),
      );
      let concluiu = false;
      void service.desligarAoSair().then(() => (concluiu = true));
      tick();
      http
        .expectOne(`${RAIZ}/aparelho/desativar`)
        .flush(null, { status: 500, statusText: 'Erro interno' });
      tick();

      expect(concluiu).toBeTrue();
    }));

    it('nao espera quando o servico esta desligado', async () => {
      navegador.estaLigado.and.returnValue(false);

      await service.desligarAoSair();

      expect(navegador.obterRegistro).not.toHaveBeenCalled();
    });

    it('nao avisa o servidor quando o aparelho nunca foi ativado', async () => {
      await service.desligarAoSair();

      http.expectNone(`${RAIZ}/aparelho/desativar`);
      expect(navegador.prepararRegistro).not.toHaveBeenCalled();
    });
  });
});
