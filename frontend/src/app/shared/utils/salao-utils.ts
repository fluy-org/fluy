import {
  FUSOS_HORARIOS_BRASIL,
  LIMITE_SUBDOMINIO,
  type FusoHorarioBrasil,
} from '@fluy/schema';

export const ROTULOS_FUSO_HORARIO: Record<FusoHorarioBrasil, string> = {
  'America/Noronha': 'Fernando de Noronha',
  'America/Sao_Paulo': 'Brasília',
  'America/Manaus': 'Manaus',
  'America/Rio_Branco': 'Rio Branco',
};

export function formatarFusoHorario(fuso: string): string {
  if (!fuso) return '';
  const rotulo = ROTULOS_FUSO_HORARIO[fuso as FusoHorarioBrasil];
  return rotulo ? `Horário de ${rotulo}` : fuso;
}

export function normalizarCep(valor: string): string {
  return valor.replace(/\D/g, '').slice(0, 8);
}

export function formatarCep(valor: string): string {
  const digitos = normalizarCep(valor);

  if (digitos.length <= 5) {
    return digitos;
  }

  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

export function normalizarSubdominioEmDigitacao(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+/, '')
    .slice(0, LIMITE_SUBDOMINIO);
}

export function normalizarSubdominio(valor: string): string {
  return normalizarSubdominioEmDigitacao(valor)
    .replace(/-+$/, '');
}

export function obterFusoHorarioPadrao(): FusoHorarioBrasil {
  try {
    const fusoDetectado = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if ((FUSOS_HORARIOS_BRASIL as readonly string[]).includes(fusoDetectado)) {
      return fusoDetectado as FusoHorarioBrasil;
    }
  } catch {
    // Fallback seguro quando o ambiente não expõe Intl.DateTimeFormat
  }

  return 'America/Sao_Paulo';
}

export function gerarUrlMapaSalao(salao: {
  endereco: string;
  logradouro?: string | null;
  numero?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  cep?: string | null;
}): string {
  const partesEstruturadas = [
    salao.logradouro,
    salao.numero,
    salao.bairro,
    salao.cidade && salao.uf ? `${salao.cidade} - ${salao.uf}` : salao.cidade,
    salao.cep,
  ].filter((parte): parte is string => Boolean(parte?.trim()));

  const consulta =
    partesEstruturadas.length > 0
      ? partesEstruturadas.join(', ')
      : salao.endereco;

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
}

export function gerarUrlWhatsapp({
  numero,
  mensagem,
}: {
  numero: string;
  mensagem?: string;
}): string | null {
  const digitos = numero.replace(/\D/g, '');
  if (!digitos) {
    return null;
  }

  const base = `https://wa.me/${digitos}`;
  if (!mensagem?.trim()) {
    return base;
  }

  return `${base}?text=${encodeURIComponent(mensagem.trim())}`;
}
