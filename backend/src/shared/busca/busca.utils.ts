export function montarPadraoBuscaNome({ termo }: { termo: string }): string {
  return `%${termo.replace(/[\\%_]/g, '\\$&')}%`;
}

// "Ana 2" é busca por nome: procurar "2" nos telefones traria quase todas.
export function extrairDigitos({ termo }: { termo: string }): string {
  if (/\p{L}/u.test(termo)) {
    return '';
  }

  return termo.replace(/\D/g, '');
}
