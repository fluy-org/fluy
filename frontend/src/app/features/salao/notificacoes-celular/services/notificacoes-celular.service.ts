import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import type {
  AtivarAparelhoNotificacaoDto,
  AtualizarPreferenciasNotificacaoDto,
  IdentificarAparelhoNotificacaoDto,
  NotificacaoCelularResponseDto,
  PreferenciasNotificacaoResponseDto,
  SituacaoAparelhoNotificacaoResponseDto,
} from '@fluy/schema';
import { firstValueFrom, timeout } from 'rxjs';
import { ContaService } from '@app/features/auth/services/conta.service';
import type {
  AtivacaoAparelho,
  ResultadoAtivacao,
  SituacaoNotificacoes,
} from '@app/features/salao/notificacoes-celular/contracts';
import {
  LIMITE_AVISO_SAIDA_MS,
  LIMITE_INSCRICAO_MS,
  LIMITE_SAIDA_MS,
} from '@app/features/salao/notificacoes-celular/notificacoes-celular-data';
import {
  comLimite,
  converterChavePublica,
  usaMesmaChave,
} from '@app/features/salao/notificacoes-celular/utils/notificacoes-celular-utils';
import { AtivacaoAparelhoService } from './ativacao-aparelho.service';
import { NavegadorNotificacoesService } from './navegador-notificacoes.service';

@Injectable({ providedIn: 'root' })
export class NotificacoesCelularService {
  private readonly http = inject(HttpClient);
  private readonly navegador = inject(NavegadorNotificacoesService);
  private readonly ativacaoAparelho = inject(AtivacaoAparelhoService);
  private readonly contaService = inject(ContaService);

  private readonly _situacao = signal<SituacaoNotificacoes | null>(null);
  private readonly preferenciasSalvas =
    signal<PreferenciasNotificacaoResponseDto | null>(null);
  private readonly mudancasPendentes = signal<
    AtualizarPreferenciasNotificacaoDto[]
  >([]);

  private chavePublica: string | null = null;
  private filaPreferencias: Promise<unknown> = Promise.resolve();
  private versaoPreferencias = 0;
  private carga = 0;
  // Muda ao sair da conta: respostas da conta anterior são descartadas.
  private sessao = 0;
  private ativando = false;
  private versaoAparelho = 0;
  private cancelamento: Promise<unknown> = Promise.resolve();
  private religamento: Promise<boolean> = Promise.resolve(false);

  readonly situacao = this._situacao.asReadonly();
  readonly salvandoPreferencias = computed(
    () => this.mudancasPendentes().length > 0,
  );
  readonly preferencias =
    computed<PreferenciasNotificacaoResponseDto | null>(() => {
      const salvas = this.preferenciasSalvas();

      return (
        salvas &&
        this.mudancasPendentes().reduce<PreferenciasNotificacaoResponseDto>(
          (atuais, mudanca) => ({ ...atuais, ...mudanca }),
          salvas,
        )
      );
    });

  async carregar(): Promise<void> {
    const carga = ++this.carga;
    const situacao = await this.consultarSituacao(carga);

    if (carga === this.carga) {
      this._situacao.set(situacao);
    }
  }

  // O iPhone só aceita o pedido de permissão dentro do toque da pessoa: nada
  // assíncrono pode vir antes de pedirPermissao().
  async ativar(): Promise<ResultadoAtivacao> {
    const pedido = this.navegador.pedirPermissao();
    this.carga++;
    this.versaoAparelho++;
    this.ativando = true;

    try {
      return await this.concluirAtivacao({ pedido, sessao: this.sessao });
    } finally {
      this.ativando = false;
      this.versaoAparelho++;
    }
  }

  // O navegador pode trocar ou perder a inscrição sozinho, e as notificações
  // parariam sem aviso. Já sem "Sair", a inscrição de quem usou este navegador
  // antes entregaria os dados daquele salão a quem entrou agora.
  async conferirAparelho(): Promise<void> {
    if (!this.navegador.estaLigado()) {
      return;
    }

    try {
      const inscricao = await this.obterInscricao();
      const ativacao = this.ativacaoAparelho.buscar();

      // Com o mesmo endereço, foi o servidor que desligou o aparelho (outra
      // conta ou limite de aparelhos): religar desfaria essa escolha.
      if (
        ativacao &&
        ativacao.endereco !== inscricao?.endpoint &&
        !this.ativando
      ) {
        this.religamento = this.religar(ativacao).catch(() => false);

        if (await this.religamento) {
          return;
        }
      }

      if (inscricao) {
        await this.conferirPosse(inscricao);
      }
    } catch {
      return;
    }
  }

  // Só compara com o que o navegador já sabe, sem consultar o servidor.
  permissaoMudou(): boolean {
    switch (this._situacao()) {
      case 'ativo':
        return this.navegador.permissao() !== 'granted';
      case 'desativado':
        return this.navegador.permissao() === 'denied';
      case 'negado':
        return this.navegador.permissao() !== 'denied';
      default:
        return false;
    }
  }

  async desativar(): Promise<void> {
    this.carga++;
    await this.religamento;

    const inscricao = await this.obterInscricao();

    if (inscricao) {
      await this.desligarInscricao({ inscricao });
    }

    this.ativacaoAparelho.esquecer();
    this.definirSituacao('desativado');
  }

  updatePreferencias(
    mudanca: AtualizarPreferenciasNotificacaoDto,
  ): Promise<boolean> {
    const sessao = this.sessao;
    this.versaoPreferencias++;
    this.mudancasPendentes.update((pendentes) => [...pendentes, mudanca]);

    // Uma por vez: em paralelo, a resposta mais antiga poderia chegar por
    // último e desfazer a escolha mais recente.
    const envio = this.filaPreferencias.then(async () => {
      try {
        if (sessao !== this.sessao) {
          return false;
        }

        const salvas = await firstValueFrom(
          this.http.patch<PreferenciasNotificacaoResponseDto>(
            '/notificacoes-celular/preferencias',
            mudanca,
          ),
        );

        if (sessao !== this.sessao) {
          return false;
        }

        this.preferenciasSalvas.set(salvas);
        return true;
      } finally {
        this.versaoPreferencias++;
        this.mudancasPendentes.update((pendentes) =>
          pendentes.filter((pendente) => pendente !== mudanca),
        );
      }
    });

    this.filaPreferencias = envio.catch(() => undefined);
    return envio;
  }

  // Nunca falha nem passa do limite: a pessoa sempre consegue sair da conta.
  async desligarAoSair(): Promise<void> {
    this.sessao++;
    this.ativacaoAparelho.esquecer();

    if (!this.navegador.estaLigado()) {
      return;
    }

    try {
      await comLimite({
        promessa: this.desligarInscricaoAtual(),
        limiteMs: LIMITE_SAIDA_MS,
      });
    } catch {
      return;
    }
  }

  limpar(): void {
    this.sessao++;
    this.carga++;
    this.versaoPreferencias++;
    this.filaPreferencias = Promise.resolve();
    this.chavePublica = null;
    this._situacao.set(null);
    this.preferenciasSalvas.set(null);
    this.mudancasPendentes.set([]);
  }

  private async concluirAtivacao(input: {
    pedido: Promise<NotificationPermission>;
    sessao: number;
  }): Promise<ResultadoAtivacao> {
    const permissao = await input.pedido;

    if (permissao !== 'granted') {
      if (permissao === 'denied') {
        this.definirSituacao('negado');
        return 'negado';
      }

      return 'sem-resposta';
    }

    const registro = await this.navegador.prepararRegistro();

    if (!registro) {
      this.definirSituacao('nao-pronto');
      return 'nao-pronto';
    }

    await this.religamento;
    await this.inscreverAparelho({ registro, sessao: input.sessao });
    this.definirSituacao('ativo');
    return 'ativo';
  }

  private async consultarSituacao(
    carga: number,
  ): Promise<SituacaoNotificacoes> {
    const precisaInstalar =
      this.navegador.ehIphoneOuIpad() && !this.navegador.estaInstalado();

    if (!precisaInstalar && !this.navegador.temSuporte()) {
      return 'sem-suporte';
    }

    const versaoPreferencias = this.versaoPreferencias;
    const { chave_publica, preferencias } = await firstValueFrom(
      this.http.get<NotificacaoCelularResponseDto>('/notificacoes-celular'),
    );

    if (carga === this.carga) {
      this.chavePublica = chave_publica;

      // Uma opção alterada durante a consulta é mais nova que esta resposta.
      if (versaoPreferencias === this.versaoPreferencias) {
        this.preferenciasSalvas.set(preferencias);
      }
    }

    if (!chave_publica) {
      return 'indisponivel';
    }

    if (precisaInstalar) {
      return 'iphone-sem-instalar';
    }

    if (!this.navegador.estaLigado()) {
      return 'indisponivel';
    }

    if (this.navegador.permissao() === 'denied') {
      return 'negado';
    }

    const registro = await this.navegador.prepararRegistro();

    if (!registro) {
      return 'nao-pronto';
    }

    await this.religamento;
    const inscricao = await registro.pushManager.getSubscription();

    if (
      !inscricao ||
      !usaMesmaChave({ inscricao, chavePublica: chave_publica })
    ) {
      return 'desativado';
    }

    return (await this.conferirPosse(inscricao)) ? 'ativo' : 'desativado';
  }

  private async conferirPosse(inscricao: PushSubscription): Promise<boolean> {
    const { sessao, versaoAparelho } = this;
    const dados: IdentificarAparelhoNotificacaoDto = {
      endereco: inscricao.endpoint,
    };
    const { ativo } = await firstValueFrom(
      this.http.post<SituacaoAparelhoNotificacaoResponseDto>(
        '/notificacoes-celular/aparelho/situacao',
        dados,
      ),
    );

    // Uma ativação começada nesse meio-tempo já passou o aparelho para esta
    // conta: a resposta ficou velha.
    if (
      ativo === false &&
      !this.ativando &&
      sessao === this.sessao &&
      versaoAparelho === this.versaoAparelho
    ) {
      if (this.ativacaoAparelho.buscar()?.endereco === inscricao.endpoint) {
        this.ativacaoAparelho.esquecer();
      }

      this.cancelamento = inscricao.unsubscribe().catch(() => false);
      await this.cancelamento;
    }

    return ativo;
  }

  private async religar(ativacao: AtivacaoAparelho): Promise<boolean> {
    if (this.navegador.permissao() !== 'granted') {
      return false;
    }

    const { sessao } = this;
    // Sem o cache, que pode ser da conta que usou o painel antes desta.
    const { id } = await this.contaService.consultarAtual(true);
    this.garantirMesmaSessao(sessao);

    if (id !== ativacao.usuarioId) {
      this.ativacaoAparelho.esquecer();
      return false;
    }

    const { chave_publica } = await firstValueFrom(
      this.http.get<NotificacaoCelularResponseDto>('/notificacoes-celular'),
    );
    const registro = await this.navegador.prepararRegistro();
    this.garantirMesmaSessao(sessao);

    if (!chave_publica || !registro) {
      return false;
    }

    this.chavePublica = chave_publica;
    await this.inscreverAparelho({ registro, sessao, usuarioId: id });
    this.versaoAparelho++;

    return true;
  }

  private async inscreverAparelho(input: {
    registro: ServiceWorkerRegistration;
    sessao: number;
    usuarioId?: string;
  }): Promise<void> {
    const { inscricao, criada } = await this.obterOuCriarInscricao(
      input.registro,
    );

    try {
      this.garantirMesmaSessao(input.sessao);
      await firstValueFrom(
        this.http.put<SituacaoAparelhoNotificacaoResponseDto>(
          '/notificacoes-celular/aparelho',
          montarAparelho(inscricao),
        ),
      );
      this.garantirMesmaSessao(input.sessao);
    } catch (erro) {
      if (criada) {
        await inscricao.unsubscribe().catch(() => false);
      }

      throw erro;
    }

    await this.guardarAtivacao({ ...input, endereco: inscricao.endpoint });
  }

  // O aparelho já está ativo: falhar aqui só impede de religar sozinho depois.
  private async guardarAtivacao(input: {
    endereco: string;
    sessao: number;
    usuarioId?: string;
  }): Promise<void> {
    try {
      const usuarioId =
        input.usuarioId ?? (await this.contaService.consultarAtual(true)).id;
      this.garantirMesmaSessao(input.sessao);
      this.ativacaoAparelho.guardar({ usuarioId, endereco: input.endereco });
    } catch {
      return;
    }
  }

  private async obterOuCriarInscricao(
    registro: ServiceWorkerRegistration,
  ): Promise<{ inscricao: PushSubscription; criada: boolean }> {
    const chavePublica = this.chavePublica;

    if (!chavePublica) {
      throw new Error('As notificações ainda não estão disponíveis.');
    }

    // Uma inscrição que está sendo cancelada não pode ser reaproveitada.
    await this.cancelamento;
    const atual = await registro.pushManager.getSubscription();

    if (atual && usaMesmaChave({ inscricao: atual, chavePublica })) {
      return { inscricao: atual, criada: false };
    }

    // O navegador recusa uma inscrição nova enquanto existir outra feita com
    // uma chave diferente.
    await atual?.unsubscribe();

    const inscricao = await comLimite({
      promessa: registro.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: converterChavePublica(chavePublica),
      }),
      limiteMs: LIMITE_INSCRICAO_MS,
    });

    return { inscricao, criada: true };
  }

  private async obterInscricao(): Promise<PushSubscription | null> {
    const registro = await this.navegador.obterRegistro();

    return (await registro?.pushManager.getSubscription()) ?? null;
  }

  private async desligarInscricaoAtual(): Promise<void> {
    const inscricao = await this.obterInscricao();

    if (inscricao) {
      await this.desligarInscricao({
        inscricao,
        limiteServidorMs: LIMITE_AVISO_SAIDA_MS,
      });
      this.definirSituacao('desativado');
    }
  }

  // Basta um dos dois lados dar certo para as notificações pararem: sem a
  // inscrição no navegador, o endereço que ficou no servidor deixa de existir.
  private async desligarInscricao(input: {
    inscricao: PushSubscription;
    limiteServidorMs?: number;
  }): Promise<void> {
    const { inscricao, limiteServidorMs } = input;
    const dados: IdentificarAparelhoNotificacaoDto = {
      endereco: inscricao.endpoint,
    };
    const pedido = this.http.post<SituacaoAparelhoNotificacaoResponseDto>(
      '/notificacoes-celular/aparelho/desativar',
      dados,
    );
    const [servidor, navegador] = await Promise.allSettled([
      firstValueFrom(
        limiteServidorMs ? pedido.pipe(timeout(limiteServidorMs)) : pedido,
      ),
      inscricao.unsubscribe(),
    ]);
    const cancelada = navegador.status === 'fulfilled' && navegador.value;

    if (servidor.status === 'rejected' && !cancelada) {
      throw servidor.reason;
    }
  }

  private garantirMesmaSessao(sessao: number): void {
    if (sessao !== this.sessao) {
      throw new Error('A conta mudou durante a ativação.');
    }
  }

  // Uma consulta começada antes desta mudança não pode sobrescrevê-la.
  private definirSituacao(situacao: SituacaoNotificacoes): void {
    this.carga++;
    this._situacao.set(situacao);
  }
}

function montarAparelho(
  inscricao: PushSubscription,
): AtivarAparelhoNotificacaoDto {
  const { keys } = inscricao.toJSON();

  return {
    endereco: inscricao.endpoint,
    chaves: { p256dh: keys?.['p256dh'] ?? '', auth: keys?.['auth'] ?? '' },
  };
}
