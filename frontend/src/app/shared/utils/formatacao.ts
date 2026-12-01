import { formatarWhatsappInternacional } from '@fluy/schema';

export function formatarValor(valor: number): string {
  if (!Number.isFinite(valor)) {
    return 'R$ 0,00';
  }

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
}

export function formatarDuracao(duracaoMin: number): string {
  const horas = Math.floor(duracaoMin / 60);
  const minutos = duracaoMin % 60;

  if (horas === 0) {
    return `${minutos} min`;
  }

  if (minutos === 0) {
    return `${horas}h`;
  }

  return `${horas}h${minutos.toString().padStart(2, '0')}`;
}

export function formatarWhatsapp(whatsapp: string): string {
  return formatarWhatsappInternacional(whatsapp);
}
