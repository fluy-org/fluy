import type {
  FormaPagamentoOffline,
  ModalidadeCobrancaOnline,
  ModalidadePagamentoGateway,
} from '@fluy/schema';
import { formatarDataPorExtenso, formatarValor } from '@app/shared/utils/formatacao';

export type RegraPagamentoCliente = {
  permiteOnline: boolean;
  exigeOnline: boolean;
  modalidadesAceitas: ModalidadePagamentoGateway[];
};

export function avaliarRegraPagamentoCliente({
  preco,
  valorSinal,
  pagamentoOnlineDisponivel,
  modalidadeCobrancaOnline,
  pagamentoOnlineObrigatorio,
}: {
  preco: number;
  valorSinal: number;
  pagamentoOnlineDisponivel: boolean;
  modalidadeCobrancaOnline: ModalidadeCobrancaOnline;
  pagamentoOnlineObrigatorio: boolean;
}): RegraPagamentoCliente {
  if (preco <= 0 || !pagamentoOnlineDisponivel) {
    return {
      permiteOnline: false,
      exigeOnline: false,
      modalidadesAceitas: [],
    };
  }

  let modalidadesAceitas: ModalidadePagamentoGateway[] = [];
  if (modalidadeCobrancaOnline === 'sinal') {
    modalidadesAceitas = valorSinal > 0 ? ['sinal'] : [];
  } else if (modalidadeCobrancaOnline === 'total') {
    modalidadesAceitas = ['total'];
  } else {
    modalidadesAceitas =
      valorSinal > 0 && valorSinal < preco ? ['sinal', 'total'] : ['total'];
  }

  const permiteOnline = modalidadesAceitas.length > 0;
  return {
    permiteOnline,
    exigeOnline: permiteOnline && pagamentoOnlineObrigatorio,
    modalidadesAceitas,
  };
}

export function rotuloFormaPagamentoOffline(
  forma: FormaPagamentoOffline,
): string {
  switch (forma) {
    case 'whatsapp':
      return 'Pelo WhatsApp';
    case 'ambos':
      return 'No salão ou pelo WhatsApp';
    default:
      return 'No salão';
  }
}

export function textoAcaoFormaOffline(forma: FormaPagamentoOffline): string {
  switch (forma) {
    case 'whatsapp':
      return 'Combinar pelo WhatsApp';
    case 'ambos':
      return 'Pagar no salão ou combinar pelo WhatsApp';
    default:
      return 'Pagar no salão';
  }
}

export function textoDescricaoFormaOffline(
  forma: FormaPagamentoOffline,
): string {
  switch (forma) {
    case 'whatsapp':
      return 'Após confirmar, combine o pagamento com o salão pelo WhatsApp.';
    case 'ambos':
      return 'Você pode pagar no salão no dia do atendimento ou combinar pelo WhatsApp.';
    default:
      return 'O pagamento é feito diretamente no salão no dia do atendimento.';
  }
}

export function aceitaWhatsappOffline(forma: FormaPagamentoOffline): boolean {
  return forma === 'whatsapp' || forma === 'ambos';
}

export function gerarMensagemWhatsappPagamento({
  procedimento,
  data,
  hora,
  valor,
}: {
  procedimento: string;
  data: string;
  hora: string;
  valor: number;
}): string {
  return `Olá! Acabei de agendar ${procedimento} para ${formatarDataPorExtenso(data)} às ${hora} (valor: ${formatarValor(valor)}). Gostaria de combinar o pagamento.`;
}

export function gerarMensagemWhatsappCancelamento({
  procedimento,
  valorPago,
  valorSinal,
}: {
  procedimento: string;
  valorPago: number;
  valorSinal: number;
}): string {
  const restante = Math.max(0, valorPago - valorSinal);
  if (valorSinal > 0 && restante > 0) {
    return `Olá! Quero conversar sobre o cancelamento ou remarcação do agendamento de ${procedimento}. Paguei ${formatarValor(valorPago)} (sinal ${formatarValor(valorSinal)} e restante ${formatarValor(restante)}).`;
  }
  return `Olá! Quero conversar sobre o cancelamento ou remarcação do agendamento de ${procedimento} (valor pago: ${formatarValor(valorPago)}).`;
}
