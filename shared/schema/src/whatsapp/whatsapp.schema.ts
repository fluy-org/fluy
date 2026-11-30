import { z } from "zod";

const FORMATO_WHATSAPP_BRASILEIRO = /^\+55[1-9]{2}(9\d{8}|[2-5]\d{7})$/;

/**
 * Converte entradas brasileiras digitadas ou coladas para E.164 (+55...).
 * Entradas iniciadas com "+" preservam o prefixo explícito para validação posterior.
 */
export function normalizarWhatsappInternacional(valor: string): string {
  const texto = valor.trim();
  const digitos = texto.replace(/\D/g, "");

  if (!digitos) {
    return "";
  }

  if (texto.startsWith("+")) {
    return `+${digitos}`;
  }

  const semCodigoPais =
    (digitos.length === 12 || digitos.length === 13) &&
    digitos.startsWith("55")
      ? digitos.slice(2)
      : digitos;

  if (semCodigoPais.length === 10 || semCodigoPais.length === 11) {
    return `+55${semCodigoPais}`;
  }

  return semCodigoPais;
}

function possuiDigitosSuficientesBrasil(valor: string): boolean {
  if (!valor) {
    return false;
  }

  if (valor.startsWith("+55")) {
    return valor.slice(3).length >= 10;
  }

  if (valor.startsWith("+")) {
    return valor.slice(1).length >= 10;
  }

  return valor.length >= 10;
}

export const whatsappInternacionalSchema = z
  .string()
  // `overwrite` preserva o tipo string no JSON Schema usado pelo Swagger.
  // Diferente de `transform`, ele normaliza sem tornar o contrato impossível
  // de representar durante a inicialização do backend.
  .overwrite(normalizarWhatsappInternacional)
  .refine(
    possuiDigitosSuficientesBrasil,
    "Confira o número: faltam dígitos. Use DDD + número.",
  )
  .regex(
    FORMATO_WHATSAPP_BRASILEIRO,
    "Informe um WhatsApp válido com DDD + número.",
  );

export function formatarWhatsappInternacional(valor: string): string {
  const normalizado = normalizarWhatsappInternacional(valor);
  const brasileiro = normalizado.match(/^\+55(\d{2})(\d{8,9})$/);

  if (!brasileiro) {
    return normalizado;
  }

  const [, ddd, numero] = brasileiro;
  const tamanhoPrefixo = numero.length === 9 ? 5 : 4;

  return `+55 (${ddd}) ${numero.slice(0, tamanhoPrefixo)}-${numero.slice(tamanhoPrefixo)}`;
}
