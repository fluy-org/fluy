import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  formatarEnderecoSalao,
  type ProcedimentoPublicoResponseDto,
  type SalaoPublicoResponseDto,
} from '@fluy/schema';
import {
  avaliarRegraPagamentoCliente,
  textoAcaoFormaOffline,
  textoDescricaoFormaOffline,
} from '@app/features/pagina-cliente/pagina-cliente-utils';
import { gerarUrlMapaSalao } from '@app/shared/utils/salao-utils';
import { formatarDataPorExtenso } from '@app/shared/utils/formatacao';
import { IonButton, IonIcon, IonImg, IonText } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  cashOutline,
  informationCircleOutline,
  locationOutline,
  radioButtonOff,
  radioButtonOn,
  sparklesOutline,
} from 'ionicons/icons';
import {
  LIMITE_REFERENCIAS_POR_AGENDAMENTO,
  TAMANHO_MAXIMO_REFERENCIA_BYTES,
  TIPOS_REFERENCIA_ACEITOS,
} from '@app/features/pagina-cliente/pagina-cliente-data';

export type ConfirmacaoAgendamentoEvento = {
  referencias: File[];
  opcaoPagamento: 'online' | 'no_salao';
};

type ReferenciaSelecionada = {
  arquivo: File;
  url: string;
};

@Component({
  selector: 'app-confirmacao-agendamento',
  standalone: true,
  imports: [IonButton, IonIcon, IonImg, IonText],
  templateUrl: './confirmacao-agendamento.component.html',
  styleUrls: ['./confirmacao-agendamento.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmacaoAgendamentoComponent implements OnDestroy {
  readonly salao = input.required<SalaoPublicoResponseDto>();
  readonly procedimento = input.required<ProcedimentoPublicoResponseDto>();
  readonly data = input.required<string>();
  readonly hora = input.required<string>();
  readonly salvando = input(false);
  readonly erro = input<string | null>(null);

  readonly voltar = output<void>();
  readonly confirmar = output<ConfirmacaoAgendamentoEvento>();
  readonly seletorArquivo =
    viewChild<ElementRef<HTMLInputElement>>('seletorReferencia');
  readonly referencias = signal<ReferenciaSelecionada[]>([]);
  readonly erroReferencia = signal<string | null>(null);
  readonly limiteReferencias = LIMITE_REFERENCIAS_POR_AGENDAMENTO;
  readonly formatarEndereco = formatarEnderecoSalao;
  readonly gerarUrlMapa = gerarUrlMapaSalao;

  readonly opcaoPagamento = signal<'online' | 'no_salao'>('online');

  readonly regraPagamento = computed(() => {
    const salao = this.salao();
    const procedimento = this.procedimento();
    return avaliarRegraPagamentoCliente({
      preco: procedimento.preco,
      valorSinal: procedimento.valor_sinal,
      pagamentoOnlineDisponivel: salao.pagamento_online_disponivel,
      modalidadeCobrancaOnline: salao.modalidade_cobranca_online,
      pagamentoOnlineObrigatorio: salao.pagamento_online_obrigatorio,
    });
  });

  readonly podeEscolherPagamento = computed(() => {
    const regra = this.regraPagamento();
    return regra.permiteOnline && !regra.exigeOnline;
  });

  readonly devePagarNoSalao = computed(() => {
    const regra = this.regraPagamento();
    if (!regra.permiteOnline) return true;
    if (this.podeEscolherPagamento() && this.opcaoPagamento() === 'no_salao') {
      return true;
    }
    return false;
  });

  readonly textoAcaoOffline = computed(() =>
    textoAcaoFormaOffline(this.salao().forma_pagamento_offline),
  );

  readonly descricaoOffline = computed(() =>
    textoDescricaoFormaOffline(this.salao().forma_pagamento_offline),
  );

  readonly resumoPagarAgora = computed(() => {
    const procedimento = this.procedimento();
    if (procedimento.preco === 0) return 'Gratuito';
    if (this.devePagarNoSalao()) {
      const forma = this.salao().forma_pagamento_offline;
      if (forma === 'whatsapp') return 'R$ 0,00 · Combinar no WhatsApp';
      if (forma === 'ambos') return 'R$ 0,00 · No salão ou WhatsApp';
      return 'R$ 0,00 · No atendimento';
    }

    const modalidades = this.regraPagamento().modalidadesAceitas;
    if (modalidades.length === 2) {
      return `A partir de ${this.formatarPreco(procedimento.valor_sinal)} (sinal ou total)`;
    }
    if (modalidades[0] === 'sinal') {
      return this.formatarPreco(procedimento.valor_sinal);
    }
    return this.formatarPreco(procedimento.preco);
  });

  readonly valorRestanteDepois = computed(() => {
    if (this.devePagarNoSalao()) return 0;
    const modalidades = this.regraPagamento().modalidadesAceitas;
    if (modalidades.length !== 1 || modalidades[0] !== 'sinal') return 0;
    const restante = this.procedimento().preco - this.procedimento().valor_sinal;
    return restante > 0 ? restante : 0;
  });

  readonly textoOpcaoOnline = computed(() => {
    const modalidades = this.regraPagamento().modalidadesAceitas;
    if (modalidades.length === 2) {
      return `Sinal de ${this.formatarPreco(this.procedimento().valor_sinal)} ou valor total via Pix (prazo de ${this.salao().prazo_reserva_min} min).`;
    }
    if (modalidades[0] === 'sinal') {
      return `Sinal de ${this.formatarPreco(this.procedimento().valor_sinal)} via Pix (prazo de ${this.salao().prazo_reserva_min} min).`;
    }
    return `Valor total de ${this.formatarPreco(this.procedimento().preco)} via Pix (prazo de ${this.salao().prazo_reserva_min} min).`;
  });

  readonly textoBotaoConfirmar = computed(() => {
    if (this.salvando()) return 'Preparando...';
    if (this.devePagarNoSalao()) return 'Confirmar agendamento';

    const modalidades = this.regraPagamento().modalidadesAceitas;
    if (modalidades.length === 2) {
      return `Ir para pagamento (a partir de ${this.formatarPreco(this.procedimento().valor_sinal)})`;
    }
    if (modalidades[0] === 'sinal') {
      return `Reservar e pagar sinal (${this.formatarPreco(this.procedimento().valor_sinal)})`;
    }
    return `Reservar e pagar ${this.formatarPreco(this.procedimento().preco)}`;
  });

  constructor() {
    addIcons({
      calendarOutline,
      cashOutline,
      informationCircleOutline,
      locationOutline,
      radioButtonOff,
      radioButtonOn,
      sparklesOutline,
    });
  }

  ngOnDestroy(): void {
    this.referencias().forEach(({ url }) => URL.revokeObjectURL(url));
  }

  abrirSeletor(): void {
    this.seletorArquivo()?.nativeElement.click();
  }

  selecionarOpcaoPagamento(opcao: 'online' | 'no_salao'): void {
    this.opcaoPagamento.set(opcao);
  }

  selecionarReferencias(evento: Event): void {
    const seletor = evento.target as HTMLInputElement;
    const arquivos = Array.from(seletor.files ?? []);
    seletor.value = '';
    this.erroReferencia.set(null);

    for (const arquivo of arquivos) {
      if (this.referencias().length >= LIMITE_REFERENCIAS_POR_AGENDAMENTO) {
        this.erroReferencia.set('Você pode adicionar até 3 imagens.');
        break;
      }

      if (!TIPOS_REFERENCIA_ACEITOS.includes(arquivo.type)) {
        this.erroReferencia.set('Selecione imagens JPEG, PNG ou WebP.');
        continue;
      }

      if (arquivo.size > TAMANHO_MAXIMO_REFERENCIA_BYTES) {
        this.erroReferencia.set('Cada imagem deve ter no máximo 5 MB.');
        continue;
      }

      this.referencias.update((atuais) => [
        ...atuais,
        { arquivo, url: URL.createObjectURL(arquivo) },
      ]);
    }
  }

  removerReferencia(indice: number): void {
    const referencia = this.referencias()[indice];
    if (!referencia) return;

    URL.revokeObjectURL(referencia.url);
    this.referencias.update((atuais) =>
      atuais.filter((_, indiceAtual) => indiceAtual !== indice),
    );
    this.erroReferencia.set(null);
  }

  confirmarAgendamento(): void {
    const opcaoFinal = this.devePagarNoSalao() ? 'no_salao' : 'online';
    this.confirmar.emit({
      referencias: this.referencias().map(({ arquivo }) => arquivo),
      opcaoPagamento: opcaoFinal,
    });
  }

  formatarData(data: string): string {
    return formatarDataPorExtenso(data);
  }

  formatarPreco(valor: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(valor);
  }
}
