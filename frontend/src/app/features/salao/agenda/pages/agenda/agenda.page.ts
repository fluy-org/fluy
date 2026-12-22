import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import {
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  addOutline,
  alertCircleOutline,
  closeOutline,
  arrowForwardOutline,
  warningOutline,
  shareSocialOutline,
  checkmarkOutline,
} from 'ionicons/icons';
import {
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonModal,
  IonSpinner,
  IonText,
  IonButton,
  IonIcon,
} from '@ionic/angular/standalone';
import { ApiError } from '@app/core/errors/api-error';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { LinkPublicoComponent } from '@app/shared/components/link-publico/link-publico.component';
import { AgendamentoCardComponent } from '@app/features/salao/agenda/components/agendamento-card/agendamento-card.component';
import { CalendarioMesComponent } from '@app/shared/components/calendario-mes/calendario-mes.component';
import { NavegacaoDiaComponent } from '@app/features/salao/agenda/components/navegacao-dia/navegacao-dia.component';
import { AgendaService } from '@app/features/salao/agenda/services/agenda.service';
import { PrimeirosPassosService } from '@app/features/salao/primeiros-passos/services/primeiros-passos.service';
import { extrairDataCivil } from '@app/shared/utils/data-civil';
import {
  adicionarDiasNaData,
  agruparPorEncerramento,
  calcularIntervaloDoMes,
  extrairMesDaData,
  gerarGradeDoMes,
} from '@app/features/salao/agenda/agenda-utils';
import type { EstadoPaginaAgenda } from '@app/features/salao/agenda/contracts';

@Component({
  selector: 'app-agenda',
  templateUrl: './agenda.page.html',
  styleUrls: ['./agenda.page.scss'],
  standalone: true,
  imports: [
    NavegacaoPainelComponent,
    RouterLink,
    IonIcon,
    AgendamentoCardComponent,
    CalendarioMesComponent,
    HeaderComponent,
    LinkPublicoComponent,
    NavegacaoDiaComponent,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonModal,
    IonSpinner,
    IonText,
  ],
})
export class AgendaPage implements OnInit, OnDestroy {
  constructor() {
    addIcons({
      calendarOutline,
      addOutline,
      alertCircleOutline,
      closeOutline,
      arrowForwardOutline,
      warningOutline,
      shareSocialOutline,
      checkmarkOutline,
    });
  }
  private readonly agendaService = inject(AgendaService);
  private readonly primeirosPassosService = inject(PrimeirosPassosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly agendaDoDia = this.agendaService.agendaDoDia;
  readonly resumoDoPeriodo = this.agendaService.resumoDoPeriodo;
  readonly resumoDaFaixa = this.agendaService.resumoDaFaixa;
  readonly setup = this.primeirosPassosService.setup;
  readonly bannerPixDispensado = signal(false);
  readonly linkCopiado = signal(false);
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly offline = signal(false);

  readonly calendarioAberto = signal(false);
  readonly mesDoCalendario = signal('');
  readonly carregandoResumo = signal(false);
  readonly erroResumo = signal<string | null>(null);
  private pollingId: ReturnType<typeof setInterval> | null = null;
  private carregadoNaCriacao = false;

  readonly hojeDoSalao = computed(() => {
    const fuso = this.agendaDoDia()?.fuso_horario;
    return fuso
      ? extrairDataCivil({
          instante: new Date().toISOString(),
          fusoHorario: fuso,
        })
      : null;
  });

  readonly relacaoComHoje = computed<'passado' | 'hoje' | 'futuro'>(() => {
    const data = this.agendaDoDia()?.data;
    const hoje = this.hojeDoSalao();

    if (!data || !hoje || data === hoje) {
      return 'hoje';
    }

    return data < hoje ? 'passado' : 'futuro';
  });

  readonly grupos = computed(() =>
    agruparPorEncerramento(this.agendaDoDia()?.agendamentos ?? []),
  );

  readonly gradeDoCalendario = computed(() => {
    const mes = this.mesDoCalendario();

    return mes
      ? gerarGradeDoMes({
          mes,
          contagens: this.resumoDoPeriodo()?.dias ?? [],
        })
      : [];
  });

  readonly estadoPagina = computed<EstadoPaginaAgenda>(() => {
    if (this.carregando()) {
      return 'carregando';
    }

    if (this.offline()) {
      return 'offline';
    }

    if (this.erro()) {
      return 'erro';
    }

    return (this.agendaDoDia()?.agendamentos.length ?? 0) === 0
      ? 'vazio'
      : 'lista';
  });

  ngOnInit(): void {
    this.carregadoNaCriacao = true;
    const dataInicial =
      this.agendaService.consumirDiaSolicitado() ??
      this.route.snapshot.queryParamMap.get('data');
    void this.carregar(dataInicial ?? undefined);
    void this.primeirosPassosService
      .carregar()
      .then((setup) => {
        this.bannerPixDispensado.set(
          this.verificarBannerPixDispensado(setup.subdominio),
        );
      })
      .catch(() => {});
  }

  dispensarBannerPix(): void {
    const subdominio = this.setup()?.subdominio ?? 'geral';
    const daquiATresDias = Date.now() + 3 * 24 * 60 * 60 * 1000;
    try {
      localStorage.setItem(
        `fluy:banner-pagamento-dispensado-ate:${subdominio}`,
        daquiATresDias.toString(),
      );
    } catch {
      // Ignora erro de local storage indisponível
    }
    this.bannerPixDispensado.set(true);
  }

  private verificarBannerPixDispensado(subdominio?: string): boolean {
    const sub = subdominio ?? this.setup()?.subdominio ?? 'geral';
    try {
      const salvo = localStorage.getItem(
        `fluy:banner-pagamento-dispensado-ate:${sub}`,
      );
      if (!salvo) {
        return false;
      }
      const timestamp = Number(salvo);
      return !isNaN(timestamp) && Date.now() < timestamp;
    } catch {
      return false;
    }
  }

  ngOnDestroy(): void {
    this.pararPolling();
  }

  ionViewWillEnter(): void {
    if (this.carregadoNaCriacao) {
      this.carregadoNaCriacao = false;
      return;
    }

    const dataAlvo =
      this.agendaService.consumirDiaSolicitado() ??
      this.agendaDoDia()?.data ??
      this.route.snapshot.queryParamMap.get('data') ??
      undefined;
    const silencioso = Boolean(this.agendaDoDia());
    void this.carregar(dataAlvo, silencioso);
  }

  ionViewDidEnter(): void {
    this.iniciarPolling();
    void this.primeirosPassosService
      .carregar()
      .then((setup) => {
        this.bannerPixDispensado.set(
          this.verificarBannerPixDispensado(setup.subdominio),
        );
      })
      .catch(() => {});
  }

  ionViewDidLeave(): void {
    this.carregadoNaCriacao = false;
    this.pararPolling();
  }

  mudarDia(data: string): void {
    void this.carregar(data);
  }

  recarregar(): void {
    void this.carregar(this.agendaDoDia()?.data);
  }

  abrirCalendario(): void {
    const data = this.agendaDoDia()?.data;

    if (!data) {
      return;
    }

    this.mesDoCalendario.set(extrairMesDaData(data));
    this.calendarioAberto.set(true);
    void this.carregarResumo();
  }

  fecharCalendario(): void {
    this.calendarioAberto.set(false);
  }

  mudarMesDoCalendario(mes: string): void {
    this.mesDoCalendario.set(mes);
    void this.carregarResumo();
  }

  selecionarDiaDoCalendario(data: string): void {
    this.calendarioAberto.set(false);
    this.mudarDia(data);
  }

  irParaHojeNoCalendario(): void {
    const hoje = this.hojeDoSalao();
    if (!hoje) {
      return;
    }

    this.selecionarDiaDoCalendario(hoje);
  }

  async compartilharLinkPublico(): Promise<void> {
    const subdominio = this.setup()?.subdominio;
    if (!subdominio) {
      return;
    }

    const url = new URL(
      `/s/${encodeURIComponent(subdominio)}`,
      window.location.origin,
    ).toString();

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Agendamento online',
          text: 'Agende seu horário comigo no salão:',
          url,
        });
        return;
      } catch (error: unknown) {
        if ((error as Error)?.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      this.linkCopiado.set(true);
      setTimeout(() => {
        this.linkCopiado.set(false);
      }, 3000);
    } catch {
      const texto = encodeURIComponent(
        `Agende seu horário comigo no salão: ${url}`,
      );
      window.open(
        `https://wa.me/?text=${texto}`,
        '_blank',
        'noopener,noreferrer',
      );
    }
  }

  async carregarResumo(): Promise<void> {
    const mes = this.mesDoCalendario();
    this.carregandoResumo.set(true);
    this.erroResumo.set(null);

    try {
      await this.agendaService.getResumo(calcularIntervaloDoMes(mes));
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      // Falha no resumo não bloqueia a navegação: a grade segue clicável, só
      // fica sem a contagem de cada dia.
      this.erroResumo.set(
        error.status === 0
          ? 'Sem conexão. A contagem do mês não pôde ser carregada.'
          : error.message,
      );
    } finally {
      this.carregandoResumo.set(false);
    }
  }

  abrirDetalhe(id: string): void {
    void this.router.navigate(['/painel/agenda', id]);
  }

  async carregar(data?: string, silencioso = false): Promise<void> {
    if (!silencioso) {
      this.carregando.set(true);
      this.erro.set(null);
      this.offline.set(false);
    }

    try {
      const agenda = await this.agendaService.getLista(data);
      this.erro.set(null);
      this.offline.set(false);
      void this.carregarResumoDaFaixa(agenda.data);
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      if (!silencioso) {
        // Status 0 é falha de rede: o painel bloqueia a operação em vez de
        // bufferizar, então a tela pede nova tentativa.
        if (error.status === 0) {
          this.offline.set(true);
        } else {
          this.erro.set(error.message);
        }
      }
    } finally {
      if (!silencioso) {
        this.carregando.set(false);
      }
    }
  }

  private async carregarResumoDaFaixa(data: string): Promise<void> {
    try {
      await this.agendaService.getResumoDaFaixa({
        dataInicio: adicionarDiasNaData({ data, dias: -2 }),
        dataFim: adicionarDiasNaData({ data, dias: 2 }),
      });
    } catch {
      // A contagem da faixa é informativa e não bloqueia a agenda.
    }
  }

  private iniciarPolling(): void {
    if (this.pollingId !== null) return;

    this.pollingId = setInterval(() => {
      void this.atualizarEmSegundoPlano();
    }, 15_000);
  }

  private pararPolling(): void {
    if (this.pollingId === null) return;

    clearInterval(this.pollingId);
    this.pollingId = null;
  }

  private async atualizarEmSegundoPlano(): Promise<void> {
    if (document.hidden || this.carregando()) return;

    try {
      const agenda = await this.agendaService.getLista(
        this.agendaDoDia()?.data,
      );
      void this.carregarResumoDaFaixa(agenda.data);
    } catch {
      // A agenda atual permanece visível; a próxima rodada tenta convergir.
    }
  }
}
