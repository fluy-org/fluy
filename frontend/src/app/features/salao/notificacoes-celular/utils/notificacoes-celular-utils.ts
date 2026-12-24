export function comLimite<T>(input: {
  promessa: Promise<T>;
  limiteMs: number;
}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const relogio = setTimeout(
      () => reject(new Error('O navegador demorou para responder.')),
      input.limiteMs,
    );

    input.promessa.then(resolve, reject).finally(() => clearTimeout(relogio));
  });
}

export function converterChavePublica(chave: string): Uint8Array<ArrayBuffer> {
  const base64 = chave.replace(/-/g, '+').replace(/_/g, '/');

  return Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
}

export function usaMesmaChave(input: {
  inscricao: PushSubscription;
  chavePublica: string;
}): boolean {
  const chaveAtual = input.inscricao.options?.applicationServerKey;

  // Navegador que não informa a chave usada: não há como comparar.
  if (!chaveAtual) {
    return true;
  }

  const atual = new Uint8Array(chaveAtual);
  const esperada = converterChavePublica(input.chavePublica);

  return (
    atual.length === esperada.length &&
    atual.every((byte, indice) => byte === esperada[indice])
  );
}
