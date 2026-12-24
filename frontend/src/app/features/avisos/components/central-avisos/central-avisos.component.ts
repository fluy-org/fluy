import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnChanges,
  OnDestroy,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { AvisoResponseDto } from '@fluy/schema';
import {
  IonBadge,
  IonButton,
  IonIcon,
  IonSpinner,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alarmOutline,
  alertOutline,
  calendarOutline,
  cashOutline,
  checkmarkOutline,
  closeOutline,
  notificationsOutline,
  phonePortraitOutline,
  swapHorizontalOutline,
} from 'ionicons/icons';
import { AvisosService } from '@app/features/avisos/services/avisos.service';
import { CalendarioAgendamentoService } from '@app/features/avisos/services/calendario-agendamento.service';
import { APARENCIA_AVISO } from './central-avisos-data';

export type EscopoCentralAvisos = 'salao' | 'cliente';
export type ModoCentralAvisos = 'flutuante' | 'cabecalho' | 'bloco';

@Component({
  selector: 'app-central-avisos',
  standalone: true,
  imports: [NgTemplateOutlet, IonBadge, IonButton, IonIcon, IonSpinner],
  templateUrl: './central-avisos.component.html',
  styleUrls: ['./central-avisos.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.central-flutuante]': "modo() === 'flutuante'",
    '[class.central-cabecalho]': "modo() === 'cabecalho'",
    '[class.central-bloco]': "modo() === 'bloco'",
  },
})
export class CentralAvisosComponent implements OnChanges, OnDestroy {
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly avisosService = inject(AvisosService);
  private readonly calendarioService = inject(CalendarioAgendamentoService);

  readonly escopo = input.required<EscopoCentralAvisos>();
  readonly modo = input<ModoCentralAvisos>('bloco');
  readonly subdominio = input<string | null>(null);
  readonly credencial = input<string | null>(null);
  readonly selecionarAgendamento = output<string>();
  readonly configurarCelular = output<void>();

  readonly aparencia = APARENCIA_AVISO;
  readonly aberto = signal(false);
  readonly carregando = signal(false);
  readonly carregandoMais = signal(false);
  readonly reconhecendoId = signal<string | null>(null);
  readonly reconhecendoTodos = signal(false);
  readonly baixandoCalendarioId = signal<string | null>(null);
  readonly erro = signal<string | null>(null);
  readonly erroCalendario = signal<string | null>(null);
  readonly avisos = signal<AvisoResponseDto[]>([]);
  readonly fusoHorario = signal<string>('America/Sao_Paulo');
  readonly proximoCursor = signal<string | null>(null);

  private chaveCarregada: string | null = null;
  private pollingId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    addIcons({
      alarmOutline,
      alertOutline,
      calendarOutline,
      cashOutline,
      checkmarkOutline,
      closeOutline,
      notificationsOutline,
      phonePortraitOutline,
      swapHorizontalOutline,
    });
  }

  ngOnChanges(): void {
    const chave = this.obterChaveAtual();

    if (!chave) {
      this.pararPolling();
      return;
    }

    this.iniciarPolling();

    if (chave === this.chaveCarregada) return;

    this.chaveCarregada = chave;
    this.avisos.set([]);
    this.proximoCursor.set(null);
    void this.carregar();
  }

  ngOnDestroy(): void {
    this.pararPolling();
  }

  abrir(): void {
    this.aberto.set(true);
    void this.atualizarEmSegundoPlano();
  }

  fechar(): void {
    this.aberto.set(false);
  }

  // O ícone tocado pode sair da tela antes de o clique chegar ao documento. O
  // caminho do evento ainda mostra que ele estava dentro do painel.
  @HostListener('document:click', ['$event'])
  fecharAoClicarFora(evento: Event): void {
    if (
      this.aberto() &&
      !evento.composedPath().includes(this.elemento.nativeElement)
    ) {
      this.fechar();
    }
  }

  async carregar(cursor?: string, silencioso = false): Promise<void> {
    if (!this.podeConsultar()) return;

    if (cursor) {
      this.carregandoMais.set(true);
    } else if (!silencioso) {
      this.carregando.set(true);
    }
    this.erro.set(null);

    try {
      const resposta = await this.buscarAvisos(cursor);

      this.fusoHorario.set(resposta.fuso_horario);
      this.avisos.update((atuais) =>
        cursor
          ? this.mesclarSemDuplicar(atuais, resposta.itens)
          : resposta.itens,
      );
      this.proximoCursor.set(resposta.proximo_cursor);
    } catch {
      if (!silencioso) {
        this.erro.set('Não foi possível carregar os avisos.');
      }
    } finally {
      this.carregando.set(false);
      this.carregandoMais.set(false);
    }
  }

  async reconhecer(aviso: AvisoResponseDto): Promise<void> {
    if (
      !this.podeConsultar() ||
      this.reconhecendoId() ||
      this.reconhecendoTodos()
    ) {
      return;
    }

    this.reconhecendoId.set(aviso.id);
    this.erro.set(null);

    try {
      if (this.escopo() === 'salao') {
        await this.avisosService.reconhecerSalao(aviso.id);
      } else {
        await this.avisosService.reconhecerCliente(
          this.subdominio()!,
          this.credencial()!,
          aviso.id,
        );
      }

      this.avisos.update((atuais) =>
        atuais.filter((item) => item.id !== aviso.id),
      );
    } catch {
      this.erro.set('Não foi possível reconhecer o aviso.');
    } finally {
      this.reconhecendoId.set(null);
    }
  }

  async reconhecerTodos(): Promise<void> {
    if (
      this.escopo() !== 'salao' ||
      !this.podeConsultar() ||
      this.reconhecendoTodos() ||
      this.reconhecendoId() ||
      this.avisos().length === 0
    ) {
      return;
    }

    this.reconhecendoTodos.set(true);
    this.erro.set(null);

    try {
      await this.avisosService.reconhecerTodosSalao();
      this.avisos.set([]);
      this.proximoCursor.set(null);
    } catch {
      this.erro.set('Não foi possível marcar todos os avisos como vistos.');
    } finally {
      this.reconhecendoTodos.set(false);
    }
  }

  abrirAgendamento(agendamentoId: string): void {
    this.fechar();
    this.selecionarAgendamento.emit(agendamentoId);
  }

  abrirNotificacoesCelular(): void {
    this.fechar();
    this.configurarCelular.emit();
  }

  async baixarCalendario(aviso: AvisoResponseDto): Promise<void> {
    if (
      this.escopo() !== 'cliente' ||
      !aviso.agendamento_id ||
      !this.podeConsultar() ||
      this.baixandoCalendarioId()
    ) {
      return;
    }

    this.baixandoCalendarioId.set(aviso.id);
    this.erroCalendario.set(null);

    try {
      await this.calendarioService.baixarPublico({
        subdominio: this.subdominio()!,
        credencial: this.credencial()!,
        agendamentoId: aviso.agendamento_id,
      });
    } catch {
      this.erroCalendario.set(
        'Não foi possível baixar o evento de calendário.',
      );
    } finally {
      this.baixandoCalendarioId.set(null);
    }
  }

  textoAcaoCalendario(aviso: AvisoResponseDto): string | null {
    switch (aviso.tipo) {
      case 'agendamento_criado':
        return 'Adicionar ao calendário';
      case 'agendamento_remarcado':
        return 'Atualizar calendário';
      case 'agendamento_cancelado':
        return 'Remover do calendário';
      default:
        return null;
    }
  }

  formatarQuando(instante: string): string {
    const data = new Date(instante);
    const minutos = Math.floor((Date.now() - data.getTime()) / 60_000);

    if (minutos < 1) return 'agora';
    if (minutos < 60) return `há ${minutos} min`;
    if (minutos < 24 * 60) return `há ${Math.floor(minutos / 60)} h`;

    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: this.fusoHorario(),
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(data);
  }

  private buscarAvisos(cursor?: string) {
    if (this.escopo() === 'salao') {
      return this.avisosService.listarSalao(cursor);
    }

    return this.avisosService.listarCliente(
      this.subdominio()!,
      this.credencial()!,
      cursor,
    );
  }

  private podeConsultar(): boolean {
    return (
      this.escopo() === 'salao' ||
      Boolean(this.subdominio() && this.credencial())
    );
  }

  private obterChaveAtual(): string | null {
    if (this.escopo() === 'salao') return 'salao';

    const subdominio = this.subdominio();
    const credencial = this.credencial();
    return subdominio && credencial ? `${subdominio}:${credencial}` : null;
  }

  private mesclarSemDuplicar(
    atuais: AvisoResponseDto[],
    novos: AvisoResponseDto[],
  ): AvisoResponseDto[] {
    const ids = new Set(atuais.map((aviso) => aviso.id));
    return [...atuais, ...novos.filter((aviso) => !ids.has(aviso.id))];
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
    if (
      document.hidden ||
      this.carregando() ||
      this.carregandoMais() ||
      !this.podeConsultar()
    ) {
      return;
    }

    await this.carregar(undefined, true);
  }
}
