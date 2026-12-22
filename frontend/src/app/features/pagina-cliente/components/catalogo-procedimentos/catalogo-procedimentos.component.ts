import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type {
  FormaPagamentoOffline,
  ModalidadeCobrancaOnline,
  ProcedimentoPublicoResponseDto,
} from '@fluy/schema';
import { formatarDuracao, formatarValor } from '@app/shared/utils/formatacao';
import { gerarUrlWhatsapp } from '@app/shared/utils/salao-utils';
import {
  rotuloFormaPagamentoOffline,
} from '@app/features/pagina-cliente/pagina-cliente-utils';
import {
  IonButton,
  IonCard,
  IonIcon,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  checkmarkCircle,
  logoWhatsapp,
  sparklesOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-catalogo-procedimentos',
  standalone: true,
  imports: [IonButton, IonCard, IonIcon, IonSpinner, IonText],
  templateUrl: './catalogo-procedimentos.component.html',
  styleUrls: ['./catalogo-procedimentos.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoProcedimentosComponent {
  constructor() {
    addIcons({
      alertCircleOutline,
      checkmarkCircle,
      logoWhatsapp,
      sparklesOutline,
    });
  }

  readonly procedimentos = input.required<ProcedimentoPublicoResponseDto[]>();
  readonly procedimentoSelecionadoId = input<string | null>(null);
  readonly contatoWhatsapp = input<string | null | undefined>();
  readonly carregando = input(false);
  readonly erro = input<string | null>(null);
  readonly pagamentoOnlineDisponivel = input(true);
  readonly modalidadeCobrancaOnline = input<ModalidadeCobrancaOnline>('sinal');
  readonly pagamentoOnlineObrigatorio = input(true);
  readonly formaPagamentoOffline = input<FormaPagamentoOffline>('no_salao');

  readonly selecionar = output<ProcedimentoPublicoResponseDto>();
  readonly tentarNovamente = output<void>();

  readonly urlWhatsapp = computed(() => {
    const zap = this.contatoWhatsapp();
    if (!zap) return '';
    return (
      gerarUrlWhatsapp({
        numero: zap,
        mensagem: 'Olá, gostaria de informações sobre agendamento.',
      }) ?? ''
    );
  });

  readonly faixaPagamentoGlobal = computed<string | null>(() => {
    const pagos = this.procedimentos().filter((p) => p.preco > 0);
    if (pagos.length === 0) return null;

    if (!this.pagamentoOnlineDisponivel()) {
      const forma = this.formaPagamentoOffline();
      if (forma === 'whatsapp') return 'Agende aqui · Pagamento pelo WhatsApp';
      if (forma === 'ambos') {
        return 'Agende aqui · Pagamento no salão ou pelo WhatsApp';
      }
      return 'Agende aqui · Pagamento no salão';
    }

    if (this.modalidadeCobrancaOnline() === 'total') {
      if (this.pagamentoOnlineObrigatorio()) {
        return 'Pagamento online ao agendar';
      }
      const offline = rotuloFormaPagamentoOffline(
        this.formaPagamentoOffline(),
      ).toLowerCase();
      return `Pagamento online ou ${offline}`;
    }

    return null;
  });

  obterTagPagamentoCard(
    procedimento: ProcedimentoPublicoResponseDto,
  ): string | null {
    if (procedimento.preco === 0) return 'Gratuito';
    if (!this.pagamentoOnlineDisponivel()) return null;

    const modalidade = this.modalidadeCobrancaOnline();
    if (modalidade === 'total') return null;

    if (procedimento.valor_sinal > 0) {
      return `Sinal ${this.formatarPreco(procedimento.valor_sinal)}`;
    }

    if (modalidade === 'cliente_escolhe') {
      return 'Pagamento online';
    }

    return rotuloFormaPagamentoOffline(this.formaPagamentoOffline());
  }

  formatarPreco(preco: number): string {
    return formatarValor(preco);
  }

  formatarDuracao(duracaoMin: number): string {
    return formatarDuracao(duracaoMin);
  }
}
