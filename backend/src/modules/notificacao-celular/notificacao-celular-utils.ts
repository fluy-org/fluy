import type { ConteudoNotificacaoCelular } from '@/modules/notificacao-celular/contracts';
import {
  EMBLEMA_NOTIFICACAO,
  ICONE_NOTIFICACAO,
  MENSAGEM_NOTIFICACAO_TAMANHO_MAX,
  TITULO_NOTIFICACAO_TAMANHO_MAX,
} from '@/modules/notificacao-celular/notificacao-celular-data';

// Formato lido pelo service worker do Angular, que mostra `notification` e
// resolve o toque por `data.onActionClick`.
export function montarCorpoNotificacao({
  titulo,
  mensagem,
  rota,
  marcador,
}: ConteudoNotificacaoCelular): string {
  return JSON.stringify({
    notification: {
      title: cortarTexto({
        texto: titulo,
        limite: TITULO_NOTIFICACAO_TAMANHO_MAX,
      }),
      body: cortarTexto({
        texto: mensagem,
        limite: MENSAGEM_NOTIFICACAO_TAMANHO_MAX,
      }),
      icon: ICONE_NOTIFICACAO,
      badge: EMBLEMA_NOTIFICACAO,
      lang: 'pt-BR',
      // Sem `renotify`, a que substitui outra chega sem som nem vibração.
      ...(marcador ? { tag: marcador, renotify: true } : {}),
      data: {
        onActionClick: {
          // As operações que navegam reaproveitam qualquer aba do Fluy, até a
          // da cliente no meio de uma reserva, e perdem o que foi digitado.
          default: { operation: 'openWindow', url: rota },
        },
      },
    },
  });
}

function cortarTexto({
  texto,
  limite,
}: {
  texto: string;
  limite: number;
}): string {
  // Por caractere, e não por unidade UTF-16, para não partir um emoji.
  const caracteres = Array.from(texto);

  return caracteres.length > limite
    ? `${caracteres
        .slice(0, limite - 1)
        .join('')
        .trimEnd()}…`
    : texto;
}
