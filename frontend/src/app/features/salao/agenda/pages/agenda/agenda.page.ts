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
import type { AgendaDiaResponseDto } from '@fluy/schema';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  addOutline,
  alertCircleOutline,
  closeOutline,
} from 'ionicons/icons';
import {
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
import { CompartilhamentoService } from '@app/shared/services/compartilhamento.service';
import { StatusOperacaoComponent } from '@app/features/salao/primeiros-passos/components/status-operacao/status-operacao.component';

@Component({
  selector: 'app-agenda',
  templateUrl: './agenda.page.html',
  styleUrls: ['./agenda.page.scss'],
  standalone: true,
  imports: [
    NavegacaoPainelComponent,
    StatusOperacaoComponent,
    RouterLink,
    IonIcon,
    AgendamentoCardComponent,
    CalendarioMesComponent,
    HeaderComponent,
    NavegacaoDiaComponent,
    IonButton,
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
    });
  }
  private readonly agendaService = inject(AgendaService);
  private readonly primeirosPassosService = inject(PrimeirosPassosService);
  private readonly compartilhamentoService = inject(CompartilhamentoService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly agendaDoDia = this.agendaService.agendaDoDia;
  readonly resumoDoPeriodo = this.agendaService.resumoDoPeriodo;
  readonly resumoDaFaixa = this.agendaService.resumoDaFaixa;
  readonly setup = this.primeirosPassosService.setup;
  readonly bannerPixDispensado = signal(false);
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

  private diaPedido: string | null = null;
  private hojeAoCarregar: string | null = null;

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
      (this.agendaDoDia()
        ? this.diaAtual()
        : (this.route.snapshot.queryParamMap.get('data') ?? undefined));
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
    void this.carregar(this.diaAtual());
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

    await this.compartilhamentoService.compartilharSalao(subdominio);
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

  // Quem deixou a agenda aberta em "hoje" espera ver o dia novo depois da
  // meia-noite; sem data, o servidor responde com o hoje do salão.
  private diaAtual(): string | undefined {
    const agenda = this.agendaDoDia();
    const dia = this.diaPedido ?? agenda?.data;

    if (!dia || !agenda) {
      return dia;
    }

    const hoje = this.calcularHoje(agenda);
    return dia === this.hojeAoCarregar && dia !== hoje ? undefined : dia;
  }

  private registrarDiaCarregado(agenda: AgendaDiaResponseDto): void {
    this.diaPedido = agenda.data;
    this.hojeAoCarregar = this.calcularHoje(agenda);
  }

  private calcularHoje({ fuso_horario }: AgendaDiaResponseDto): string {
    return extrairDataCivil({
      instante: new Date().toISOString(),
      fusoHorario: fuso_horario,
    });
  }

  async carregar(data?: string, silencioso = false): Promise<void> {
    this.diaPedido = data ?? null;

    if (!silencioso) {
      this.carregando.set(true);
      this.erro.set(null);
      this.offline.set(false);
    }

    try {
      const agenda = await this.agendaService.getLista(data);
      this.registrarDiaCarregado(agenda);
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
      const agenda = await this.agendaService.getLista(this.diaAtual());
      this.registrarDiaCarregado(agenda);
      this.erro.set(null);
      this.offline.set(false);
      void this.carregarResumoDaFaixa(agenda.data);
    } catch {
      // A agenda atual permanece visível; a próxima rodada tenta convergir.
    }
  }
}
