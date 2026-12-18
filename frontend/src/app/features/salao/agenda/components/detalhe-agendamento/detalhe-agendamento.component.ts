import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AgendamentoDetalheResponseDto } from '@fluy/schema';
import {
  IonBadge,
  IonButton,
  IonIcon,
  IonText,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  chevronDownOutline,
  chevronUpOutline,
  logoWhatsapp,
  personOutline,
} from 'ionicons/icons';
import { ROTULO_METODO_PAGAMENTO_MANUAL } from '@app/shared/utils/pagamento';
import { HoraSalaoPipe } from '@app/shared/pipes/hora-salao.pipe';
import { ESTILO_ESTADO_AGENDAMENTO } from '@app/shared/utils/estado-agendamento';
import {
  formatarDuracao,
  formatarValor,
  formatarWhatsapp,
} from '@app/shared/utils/formatacao';
import {
  extrairDataCivil,
  formatarDataPorExtenso,
} from '@app/shared/utils/data-civil';

@Component({
  selector: 'app-detalhe-agendamento',
  templateUrl: './detalhe-agendamento.component.html',
  styleUrls: ['./detalhe-agendamento.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    HoraSalaoPipe,
    IonBadge,
    IonButton,
    IonIcon,
    IonText,
    RouterLink,
  ],
})
export class DetalheAgendamentoComponent {
  readonly agendamento = input.required<AgendamentoDetalheResponseDto>();
  readonly valoresExpandidos = signal(false);

  constructor() {
    addIcons({
      chevronDownOutline,
      chevronUpOutline,
      logoWhatsapp,
      personOutline,
    });
  }

  readonly estilo = computed(
    () => ESTILO_ESTADO_AGENDAMENTO[this.agendamento().estado],
  );

  readonly duracao = computed(() =>
    formatarDuracao(this.agendamento().duracao_min),
  );

  readonly dataPorExtenso = computed(() =>
    formatarDataPorExtenso(
      extrairDataCivil({
        instante: this.agendamento().inicio_em,
        fusoHorario: this.agendamento().fuso_horario,
      }),
    ),
  );

  readonly whatsapp = computed(() =>
    formatarWhatsapp(this.agendamento().cliente.whatsapp),
  );

  readonly whatsappUrl = computed(() => {
    const digitos = this.agendamento().cliente.whatsapp.replace(/\D/g, '');
    const numero =
      digitos.length === 10 || digitos.length === 11
        ? `55${digitos}`
        : digitos;
    return `https://wa.me/${numero}`;
  });

  readonly semAtendimento = computed(() => {
    const estado = this.agendamento().estado;
    return estado === 'cancelado' || estado === 'falta';
  });

  readonly resumoValores = computed(() => {
    const detalhe = this.agendamento();

    if (this.semAtendimento()) {
      return detalhe.valor_pago > 0
        ? `${formatarValor(detalhe.valor_pago)} retido de ${formatarValor(detalhe.preco_total)}`
        : `Sem cobrança · Total ${formatarValor(detalhe.preco_total)}`;
    }

    if (detalhe.valor_pendente > 0) {
      return `${formatarValor(detalhe.valor_pendente)} a receber de ${formatarValor(detalhe.preco_total)}`;
    }

    return `Quitado · ${formatarValor(detalhe.preco_total)}`;
  });

  readonly textoReservado = computed(() => {
    const detalhe = this.agendamento();
    if (detalhe.estado !== 'reservado') {
      return null;
    }

    if (!detalhe.expira_em) {
      return 'Aguardando a cliente pagar o sinal.';
    }

    const diferencaMin = Math.ceil(
      (new Date(detalhe.expira_em).getTime() - Date.now()) / 60_000,
    );

    if (diferencaMin <= 0) {
      return 'Aguardando a cliente pagar o sinal · prazo expirado';
    }

    return `Aguardando a cliente pagar o sinal · expira em ${diferencaMin} min`;
  });

  readonly textoDesfecho = computed(() => {
    const detalhe = this.agendamento();
    const desfecho = detalhe.desfecho;

    if (detalhe.estado === 'concluido') {
      const partes = [
        desfecho
          ? `Concluído em ${this.formatarDataHoraCurta({
              instante: desfecho.ocorreu_em,
              fusoHorario: detalhe.fuso_horario,
            })}`
          : 'Atendimento concluído',
      ];

      if (
        desfecho?.forma_pagamento &&
        desfecho.valor_recebido_conclusao !== null
      ) {
        partes.push(
          `${formatarValor(desfecho.valor_recebido_conclusao)} em ${ROTULO_METODO_PAGAMENTO_MANUAL[desfecho.forma_pagamento]}`,
        );
      } else if (detalhe.valor_pendente > 0) {
        partes.push(`${formatarValor(detalhe.valor_pendente)} em aberto`);
      } else {
        partes.push('Quitado');
      }

      return partes.join(' · ');
    }

    if (detalhe.estado === 'cancelado') {
      const autor =
        desfecho?.cancelado_por === 'cliente'
          ? 'Cancelado pela cliente'
          : desfecho?.cancelado_por === 'salao'
            ? 'Cancelado pelo salão'
            : 'Cancelado';
      // No cancelamento pela cliente o motivo é automático e só repetiria o autor.
      const comMotivo = desfecho?.motivo && desfecho.cancelado_por !== 'cliente'
        ? `${autor}: ${desfecho.motivo}`
        : autor;

      return detalhe.valor_pago > 0
        ? `${comMotivo} · ${formatarValor(detalhe.valor_pago)} retido`
        : comMotivo;
    }

    if (detalhe.estado === 'falta') {
      return detalhe.valor_pago > 0
        ? `Cliente não compareceu · ${formatarValor(detalhe.valor_pago)} de sinal retido`
        : 'Cliente não compareceu';
    }

    return null;
  });

  alternarValores(): void {
    this.valoresExpandidos.update((atual) => !atual);
  }

  valorFormatado(valor: number): string {
    return formatarValor(valor);
  }

  private formatarDataHoraCurta({
    instante,
    fusoHorario,
  }: {
    instante: string;
    fusoHorario: string;
  }): string {
    const dataHora = new Date(instante);
    const data = new Intl.DateTimeFormat('pt-BR', {
      timeZone: fusoHorario,
      day: '2-digit',
      month: '2-digit',
    }).format(dataHora);
    const hora = new Intl.DateTimeFormat('pt-BR', {
      timeZone: fusoHorario,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(dataHora);

    return `${data} às ${hora}`;
  }
}
