import type {
  AbstractControl,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import type { TipoChavePix } from '@fluy/schema';
import type { z } from 'zod';
import { formatarCpf, limparCpf } from '@app/shared/utils/cpf';
import { validationError } from '@app/shared/utils/validation-error';
import {
  ABA_CONFIGURACAO,
  type AbaConfiguracao,
} from '@app/features/salao/configuracao/contracts';

export function zodNumeroValidator(schema: z.ZodType): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const bruto = control.value;
    const valorNormalizado =
      bruto === '' || bruto === null || bruto === undefined
        ? null
        : typeof bruto === 'number'
          ? bruto
          : Number(bruto);

    const resultado = schema.safeParse(valorNormalizado);
    if (resultado.success) {
      return null;
    }

    const primeiraIssue = resultado.error.issues[0];
    return primeiraIssue ? validationError(primeiraIssue.message) : null;
  };
}

export function formatarCnpj(valor: string | null | undefined): string {
  const digitos = (valor ?? '').replace(/\D/g, '').slice(0, 14);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 5) return `${digitos.slice(0, 2)}.${digitos.slice(2)}`;
  if (digitos.length <= 8) {
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5)}`;
  }
  if (digitos.length <= 12) {
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8)}`;
  }
  return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8, 12)}-${digitos.slice(12)}`;
}

export function formatarChavePixParaInput({
  tipo_chave,
  chave,
}: {
  tipo_chave: TipoChavePix;
  chave: string;
}): string {
  switch (tipo_chave) {
    case 'cpf':
      return formatarCpf(chave);
    case 'cnpj':
      return formatarCnpj(chave);
    default:
      return chave;
  }
}

export function mascararChavePix({
  tipo_chave,
  chave,
}: {
  tipo_chave: TipoChavePix;
  chave: string;
}): string {
  const limpa = chave.trim();

  switch (tipo_chave) {
    case 'cpf': {
      const digitos = limparCpf(limpa);
      if (digitos.length !== 11) return '•••.•••.•••-••';
      return `•••.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-••`;
    }
    case 'cnpj': {
      const digitos = limpa.replace(/\D/g, '');
      if (digitos.length !== 14) return '••.•••.•••/••••-••';
      return `••.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/••••-••`;
    }
    case 'email': {
      const [usuario, dominio] = limpa.split('@');
      if (!usuario || !dominio) return '•••@•••';
      const prefixo = usuario.slice(0, Math.min(2, usuario.length));
      return `${prefixo}•••@${dominio}`;
    }
    case 'telefone': {
      const digitos = limpa.replace(/\D/g, '');
      const ultimos = digitos.slice(-4) || '••••';
      return `•••••-${ultimos}`;
    }
    case 'aleatoria': {
      if (limpa.length < 8) return '••••••••';
      return `${limpa.slice(0, 4)}••••-••••-${limpa.slice(-4)}`;
    }
  }
}

// `secao=pagamentos` é o formato de links antigos, que podem estar salvos.
export function resolverAbaConfiguracao({
  aba,
  secao,
}: {
  aba: string | null;
  secao: string | null;
}): AbaConfiguracao {
  if (secao === 'pagamentos') {
    return 'recebimento';
  }

  return ABA_CONFIGURACAO.find((valor) => valor === aba) ?? 'recebimento';
}
