import { LIMITE_SUBDOMINIO } from '@fluy/schema';

export function gerarSugestaoSubdominio(
  subdominio: string,
  numero: number,
): string {
  const sufixo = `-${numero}`;
  const limiteBase = LIMITE_SUBDOMINIO - sufixo.length;
  const base = subdominio.slice(0, limiteBase).replace(/-+$/, '');

  return `${base}${sufixo}`;
}
