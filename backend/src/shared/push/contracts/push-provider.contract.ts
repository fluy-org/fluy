export const PUSH_PROVIDER = Symbol('PUSH_PROVIDER');

// `inscricao_morta`: o serviço de push respondeu 404 ou 410 e o aparelho deve
// ser apagado. `falha` cobre todo o resto, inclusive tempo esgotado.
export const RESULTADO_ENVIO_PUSH = [
  'enviado',
  'inscricao_morta',
  'falha',
] as const;
export type ResultadoEnvioPush = (typeof RESULTADO_ENVIO_PUSH)[number];

export type EnviarPushInput = {
  endereco: string;
  chaves: { p256dh: string; auth: string };
  corpo: string;
  // Depois disso o serviço de push descarta a mensagem não entregue.
  validadeSegundos: number;
};

export type PushProvider = {
  // `null` sem as chaves VAPID configuradas: nada é enviado.
  readonly chavePublica: string | null;
  // Nunca rejeita.
  enviar(input: EnviarPushInput): Promise<ResultadoEnvioPush>;
};
