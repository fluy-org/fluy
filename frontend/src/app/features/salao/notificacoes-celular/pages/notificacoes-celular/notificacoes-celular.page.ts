import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import type { AtualizarPreferenciasNotificacaoDto } from '@fluy/schema';
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonText,
  type ViewWillEnter,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  phonePortraitOutline,
  timeOutline,
} from 'ionicons/icons';
import { ApiError } from '@app/core/errors/api-error';
import { OpcoesNotificacaoComponent } from '@app/features/salao/notificacoes-celular/components/opcoes-notificacao/opcoes-notificacao.component';
import { PassosInstalacaoComponent } from '@app/features/salao/notificacoes-celular/components/passos-instalacao/passos-instalacao.component';
import { PLATAFORMAS_CELULAR } from '@app/features/salao/notificacoes-celular/contracts';
import {
  CONTEUDO_SITUACAO,
  ROTULO_PLATAFORMA,
} from '@app/features/salao/notificacoes-celular/notificacoes-celular-data';
import { NavegadorNotificacoesService } from '@app/features/salao/notificacoes-celular/services/navegador-notificacoes.service';
import { NotificacoesCelularService } from '@app/features/salao/notificacoes-celular/services/notificacoes-celular.service';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import { ToastService } from '@app/shared/services/toast.service';

@Component({
  selector: 'app-notificacoes-celular',
  standalone: true,
  imports: [
    HeaderComponent,
    IonButton,
    IonCard,
    IonCardContent,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonText,
    NavegacaoPainelComponent,
    OpcoesNotificacaoComponent,
    PassosInstalacaoComponent,
  ],
  templateUrl: './notificacoes-celular.page.html',
  styleUrls: ['./notificacoes-celular.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificacoesCelularPage implements ViewWillEnter {
  private readonly notificacoesService = inject(NotificacoesCelularService);
  private readonly toastService = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly tituloSituacao =
    viewChild<string, ElementRef<HTMLElement>>('tituloSituacao', {
      read: ElementRef,
    });

  private readonly navegador = inject(NavegadorNotificacoesService);

  readonly ehIphoneOuIpad = this.navegador.ehIphoneOuIpad();
  readonly rotuloPlataforma = ROTULO_PLATAFORMA;
  // No computador, quem lê ainda vai pegar o celular: mostra os dois.
  readonly plataformasInstalacao = this.navegador.ehAndroid()
    ? (['android'] as const)
    : PLATAFORMAS_CELULAR;
  readonly situacao = this.notificacoesService.situacao;
  readonly preferencias = this.notificacoesService.preferencias;
  readonly conteudo = computed(() => {
    const situacao = this.situacao();
    return situacao && CONTEUDO_SITUACAO[situacao];
  });
  readonly mostrarInstalacao = computed(
    () =>
      !this.navegador.estaInstalado() &&
      (this.situacao() === 'desativado' || this.situacao() === 'ativo'),
  );
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly processando = signal(false);

  constructor() {
    addIcons({
      alertCircleOutline,
      checkmarkCircleOutline,
      phonePortraitOutline,
      timeOutline,
    });
  }

  ionViewWillEnter(): void {
    void this.carregar();
  }

  // A permissão muda fora do Fluy. Ao voltar, a tela já deve mostrar.
  @HostListener('document:visibilitychange')
  aoVoltarParaOApp(): void {
    if (
      !document.hidden &&
      !this.carregando() &&
      !this.processando() &&
      this.notificacoesService.permissaoMudou()
    ) {
      void this.carregar({ silencioso: true });
    }
  }

  async carregar(input?: { silencioso: boolean }): Promise<void> {
    if (!input?.silencioso) {
      this.carregando.set(true);
    }

    this.erro.set(null);

    try {
      await this.notificacoesService.carregar();
    } catch (erro) {
      if (!input?.silencioso) {
        this.erro.set(
          erro instanceof ApiError
            ? erro.message
            : 'Não foi possível verificar as notificações.',
        );
      }
    } finally {
      this.carregando.set(false);
    }
  }

  async verificarNovamente(): Promise<void> {
    const situacaoAnterior = this.situacao();
    const erroAnterior = this.erro();

    await this.carregar();

    if (this.erro()) {
      if (erroAnterior) {
        void this.toastService.info('Ainda não foi possível verificar.');
      }
    } else if (!erroAnterior && this.situacao() === situacaoAnterior) {
      void this.toastService.info(
        situacaoAnterior === 'negado'
          ? 'As notificações continuam bloqueadas neste aparelho.'
          : 'O aparelho ainda não está pronto. Espere um pouco e tente de novo.',
      );
    }

    this.focarSituacao();
  }

  async ativar(): Promise<void> {
    if (this.processando()) {
      return;
    }

    this.processando.set(true);

    try {
      const resultado = await this.notificacoesService.ativar();

      if (resultado === 'ativo') {
        void this.toastService.sucesso(
          'Notificações ativadas neste aparelho.',
        );
      } else if (resultado === 'sem-resposta') {
        void this.toastService.info(
          'Para ativar, toque em "Permitir" quando o aparelho perguntar.',
        );
      } else {
        void this.toastService.erro('As notificações não foram ativadas.');
      }

      if (resultado !== 'sem-resposta') {
        this.focarSituacao();
      }
    } catch (erro) {
      void this.toastService.erro(
        erro instanceof ApiError
          ? erro.message
          : 'Não foi possível ativar. Tente de novo ou use outro navegador.',
      );
    } finally {
      this.processando.set(false);
    }
  }

  async desativar(): Promise<void> {
    if (this.processando()) {
      return;
    }

    this.processando.set(true);

    try {
      await this.notificacoesService.desativar();
      void this.toastService.sucesso(
        'Notificações desativadas neste aparelho.',
      );
      this.focarSituacao();
    } catch (erro) {
      void this.toastService.erro(
        erro instanceof ApiError
          ? erro.message
          : 'Não foi possível desativar as notificações. Tente novamente.',
      );
    } finally {
      this.processando.set(false);
    }
  }

  async alterarPreferencias(
    mudanca: AtualizarPreferenciasNotificacaoDto,
  ): Promise<void> {
    try {
      const salvou =
        await this.notificacoesService.updatePreferencias(mudanca);

      // Em mudanças seguidas, um aviso só, no fim.
      if (salvou && !this.notificacoesService.salvandoPreferencias()) {
        void this.toastService.sucesso('Opções de notificação salvas.');
      }
    } catch {
      void this.toastService.erro(
        'Não foi possível salvar. A opção voltou ao que era antes.',
      );
    }
  }

  // O botão tocado sai da tela: sem isso, o leitor de tela perde o lugar.
  private focarSituacao(): void {
    afterNextRender(
      () => this.tituloSituacao()?.nativeElement.focus(),
      { injector: this.injector },
    );
  }
}
