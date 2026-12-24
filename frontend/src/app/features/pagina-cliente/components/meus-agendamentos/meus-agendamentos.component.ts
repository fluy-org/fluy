import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type {
  AgendamentoClienteResponseDto,
  AgendamentoPublicoDetalheResponseDto,
  EstadoAgendamento,
  FormaPagamentoOffline,
} from '@fluy/schema';
import {
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonIcon,
  IonImg,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { ESTILO_ESTADO_AGENDAMENTO } from '@app/shared/utils/estado-agendamento';
import { formatarDuracao, formatarValor } from '@app/shared/utils/formatacao';
import { gerarUrlWhatsapp } from '@app/shared/utils/salao-utils';
import {
  aceitaWhatsappOffline,
  gerarMensagemWhatsappCancelamento,
  gerarMensagemWhatsappPagamento,
  rotuloFormaPagamentoOffline,
} from '@app/features/pagina-cliente/pagina-cliente-utils';
import { extrairDataCivil } from '@app/shared/utils/data-civil';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowBackOutline,
  calendarClearOutline,
  calendarOutline,
  logoWhatsapp,
  sparklesOutline,
  timeOutline,
} from 'ionicons/icons';
import { HoraSalaoPipe } from '@app/shared/pipes/hora-salao.pipe';
import type { ReferenciaAgendamentoVisual } from '@app/features/pagina-cliente/contracts';
import {
  LIMITE_REFERENCIAS_POR_AGENDAMENTO,
  TAMANHO_MAXIMO_REFERENCIA_BYTES,
  TIPOS_REFERENCIA_ACEITOS,
} from '@app/features/pagina-cliente/pagina-cliente-data';
import { reduzirImagemGrande } from '@app/shared/utils/imagem';

@Component({
  selector: 'app-meus-agendamentos',
  standalone: true,
  imports: [
    IonBadge,
    IonButton,
    IonCard,
    IonCardContent,
    IonIcon,
    IonImg,
    IonSpinner,
    IonText,
    HoraSalaoPipe,
  ],
  templateUrl: './meus-agendamentos.component.html',
  styleUrls: ['./meus-agendamentos.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MeusAgendamentosComponent implements OnDestroy {
  readonly agendamentos = input.required<AgendamentoClienteResponseDto[]>();
  readonly fusoHorario = input.required<string>();
  readonly carregando = input(false);
  readonly erro = input<string | null>(null);
  readonly detalhe = input<AgendamentoPublicoDetalheResponseDto | null>(null);
  readonly carregandoDetalhe = input(false);
  readonly referencias = input<ReferenciaAgendamentoVisual[]>([]);
  readonly carregandoReferencias = input(false);
  readonly erroReferencias = input<string | null>(null);
  readonly enviandoReferencias = input(false);
  readonly confirmandoCancelamento = input(false);
  readonly cancelando = input(false);
  readonly erroCancelamento = input<string | null>(null);
  readonly contatoWhatsapp = input<string | null>(null);
  readonly formaPagamentoOffline = input<FormaPagamentoOffline>('no_salao');

  readonly voltar = output<void>();
  readonly selecionar = output<string>();
  readonly fecharDetalhe = output<void>();
  readonly solicitarCancelamento = output<void>();
  readonly desistirCancelamento = output<void>();
  readonly confirmarCancelamento = output<void>();
  readonly pagarReserva = output<string>();
  readonly escolherNovoHorario = output<void>();
  readonly tentarNovamente = output<void>();
  readonly salvarReferencias = output<File[]>();

  readonly seletorArquivo =
    viewChild<ElementRef<HTMLInputElement>>('seletorReferencia');
  readonly novasReferencias = signal<{ arquivo: File; url: string }[]>([]);
  readonly erroNovaReferencia = signal<string | null>(null);
  readonly limiteReferencias = LIMITE_REFERENCIAS_POR_AGENDAMENTO;

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowBackOutline,
      calendarClearOutline,
      calendarOutline,
      logoWhatsapp,
      sparklesOutline,
      timeOutline,
    });

    effect(() => {
      this.detalhe();
      untracked(() => this.limparNovasReferencias());
    });

    let estavaEnviando = false;
    effect(() => {
      const enviando = this.enviandoReferencias();
      if (estavaEnviando && !enviando && !this.erroReferencias()) {
        untracked(() => this.limparNovasReferencias());
      }
      estavaEnviando = enviando;
    });
  }

  limparNovasReferencias(): void {
    this.novasReferencias().forEach(({ url }) => URL.revokeObjectURL(url));
    this.novasReferencias.set([]);
    this.erroNovaReferencia.set(null);
  }

  ngOnDestroy(): void {
    this.limparNovasReferencias();
  }

  abrirSeletor(): void {
    this.seletorArquivo()?.nativeElement.click();
  }

  async selecionarNovasReferencias(evento: Event): Promise<void> {
    const seletor = evento.target as HTMLInputElement;
    const arquivos = Array.from(seletor.files ?? []);
    seletor.value = '';
    this.erroNovaReferencia.set(null);

    const totalAtual =
      this.referencias().length + this.novasReferencias().length;
    let adicionadas = 0;

    for (const original of arquivos) {
      if (totalAtual + adicionadas >= LIMITE_REFERENCIAS_POR_AGENDAMENTO) {
        this.erroNovaReferencia.set(
          `Você pode adicionar até ${LIMITE_REFERENCIAS_POR_AGENDAMENTO} imagens de referência no total.`,
        );
        break;
      }
      if (!TIPOS_REFERENCIA_ACEITOS.includes(original.type)) {
        this.erroNovaReferencia.set('Selecione imagens JPEG, PNG ou WebP.');
        continue;
      }
      const arquivo =
        original.size > TAMANHO_MAXIMO_REFERENCIA_BYTES
          ? await reduzirImagemGrande(original)
          : original;
      if (arquivo.size > TAMANHO_MAXIMO_REFERENCIA_BYTES) {
        this.erroNovaReferencia.set('Cada imagem deve ter no máximo 5 MB.');
        continue;
      }
      this.novasReferencias.update((atuais) => [
        ...atuais,
        { arquivo, url: URL.createObjectURL(arquivo) },
      ]);
      adicionadas++;
    }
  }

  removerNovaReferencia(indice: number): void {
    const ref = this.novasReferencias()[indice];
    if (ref) {
      URL.revokeObjectURL(ref.url);
      this.novasReferencias.update((atuais) =>
        atuais.filter((_, i) => i !== indice),
      );
      this.erroNovaReferencia.set(null);
    }
  }

  enviarNovasReferencias(): void {
    const arquivos = this.novasReferencias().map((item) => item.arquivo);
    if (!arquivos.length) return;
    this.salvarReferencias.emit(arquivos);
  }

  obterRotuloEstado(estado: EstadoAgendamento): string {
    return ESTILO_ESTADO_AGENDAMENTO[estado].rotulo;
  }

  obterCorEstado(estado: EstadoAgendamento): string {
    return ESTILO_ESTADO_AGENDAMENTO[estado].cor;
  }

  podeCancelar(item: AgendamentoPublicoDetalheResponseDto): boolean {
    const terminaEm =
      new Date(item.inicio_em).getTime() + item.duracao_min * 60_000;

    return terminaEm > Date.now();
  }

  ehReservaExpirada(item: { estado: string; motivo_cancelamento?: string | null }): boolean {
    return item.estado === 'cancelado' && item.motivo_cancelamento === 'Reserva expirada.';
  }

  ehPagoAposPrazo(item: { situacao_pagamento?: string | null }): boolean {
    return item.situacao_pagamento === 'confirmado_apos_expiracao';
  }

  obterRotuloExibicao(item: {
    estado: EstadoAgendamento;
    situacao_pagamento?: string | null;
    motivo_cancelamento?: string | null;
  }): string {
    if (this.ehPagoAposPrazo(item)) return 'Pago após o prazo';
    if (this.ehReservaExpirada(item)) return 'Reserva expirada';
    return this.obterRotuloEstado(item.estado);
  }

  obterCorExibicao(item: {
    estado: EstadoAgendamento;
    situacao_pagamento?: string | null;
    motivo_cancelamento?: string | null;
  }): string {
    if (this.ehPagoAposPrazo(item)) return 'warning';
    if (this.ehReservaExpirada(item)) return 'medium';
    return this.obterCorEstado(item.estado);
  }

  obterStatusPagamento(item: {
    estado: EstadoAgendamento;
    preco_total: number;
    valor_sinal: number;
    valor_pago: number;
    pagamento_no_salao: boolean;
    status_pagamento?: string | null;
    situacao_pagamento?: string | null;
    motivo_cancelamento?: string | null;
  }): string {
    if (this.ehPagoAposPrazo(item)) return 'Pago após o prazo';
    if (item.status_pagamento === 'estornada') return 'Estornado';
    if (item.valor_pago > 0) {
      if (item.preco_total > 0 && item.valor_pago >= item.preco_total) {
        return 'Pago integralmente';
      }
      return 'Sinal pago';
    }
    if (item.estado === 'reservado') return 'Aguardando pagamento';
    if (this.ehReservaExpirada(item)) return 'Pagamento expirado';
    if (item.estado === 'concluido') {
      return `Pago (${rotuloFormaPagamentoOffline(this.formaPagamentoOffline()).toLowerCase()})`;
    }
    if (item.estado === 'cancelado') return 'Sem cobrança';
    if (item.pagamento_no_salao) {
      return rotuloFormaPagamentoOffline(this.formaPagamentoOffline());
    }
    if (item.valor_sinal === 0) return 'Sem sinal';
    return 'Sem pagamento online';
  }

  mostrarWhatsappPagamento(item: AgendamentoPublicoDetalheResponseDto): boolean {
    return (
      item.estado === 'agendado' &&
      item.preco_total > 0 &&
      (item.valor_pago ?? 0) === 0 &&
      aceitaWhatsappOffline(this.formaPagamentoOffline()) &&
      Boolean(this.contatoWhatsapp())
    );
  }

  obterUrlWhatsappPagamento(item: AgendamentoPublicoDetalheResponseDto): string {
    const numero = this.contatoWhatsapp();
    if (!numero) return '';
    const data = extrairDataCivil({
      instante: item.inicio_em,
      fusoHorario: item.fuso_horario,
    });
    const hora = new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: item.fuso_horario,
    }).format(new Date(item.inicio_em));

    return (
      gerarUrlWhatsapp({
        numero,
        mensagem: gerarMensagemWhatsappPagamento({
          procedimento: item.procedimento.nome,
          data,
          hora,
          valor: item.preco_total,
        }),
      }) ?? ''
    );
  }

  obterUrlWhatsappCancelamento(item: AgendamentoPublicoDetalheResponseDto): string {
    const numero = this.contatoWhatsapp();
    if (!numero) return '';
    return (
      gerarUrlWhatsapp({
        numero,
        mensagem: gerarMensagemWhatsappCancelamento({
          procedimento: item.procedimento.nome,
          valorPago: item.valor_pago ?? 0,
          valorSinal: item.valor_sinal,
        }),
      }) ?? ''
    );
  }

  obterTipoCancelamentoPago(
    item: AgendamentoPublicoDetalheResponseDto,
  ): 'sem_pagamento' | 'so_sinal' | 'com_restante' | 'total_sem_sinal' {
    const pago = item.valor_pago ?? 0;
    if (pago <= 0) return 'sem_pagamento';
    if (item.valor_sinal <= 0) return 'total_sem_sinal';
    if (pago > item.valor_sinal) return 'com_restante';
    return 'so_sinal';
  }

  obterUrlWhatsapp(numero: string): string {
    return gerarUrlWhatsapp({ numero }) ?? '';
  }

  formatarDuracao(duracaoMin: number): string {
    return formatarDuracao(duracaoMin);
  }

  formatarPreco(valor: number): string {
    return formatarValor(valor);
  }
}
