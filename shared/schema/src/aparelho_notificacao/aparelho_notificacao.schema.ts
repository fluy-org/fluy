import { z } from 'zod';
import {
  ENDERECO_APARELHO_TAMANHO_MAX,
  HOSTS_SERVICO_PUSH,
  SUFIXOS_HOST_SERVICO_PUSH,
} from './aparelho_notificacao.constants.js';

function ehEnderecoDeServicoPush(endereco: string): boolean {
  let url: URL;

  try {
    url = new URL(endereco);
  } catch {
    return false;
  }

  return (
    url.protocol === 'https:' &&
    url.port === '' &&
    url.username === '' &&
    url.password === '' &&
    (HOSTS_SERVICO_PUSH.some((host) => host === url.hostname) ||
      SUFIXOS_HOST_SERVICO_PUSH.some((sufixo) => url.hostname.endsWith(sufixo)))
  );
}

const enderecoAparelhoSchema = z
  .string()
  .max(ENDERECO_APARELHO_TAMANHO_MAX, 'Endereço de notificação inválido.')
  .refine(ehEnderecoDeServicoPush, {
    message: 'Este navegador usa um serviço de notificação não reconhecido.',
  });

export const identificarAparelhoNotificacaoSchema = z
  .object({ endereco: enderecoAparelhoSchema })
  .strict()
  .meta({ id: 'IdentificarAparelhoNotificacao' });

export const ativarAparelhoNotificacaoSchema = z
  .object({
    endereco: enderecoAparelhoSchema,
    chaves: z
      .object({
        // Ponto P-256 não comprimido (65 bytes) e segredo de 16 bytes, em
        // base64url.
        p256dh: z
          .string()
          .regex(/^[A-Za-z0-9_-]{87}=?$/, 'Chave do aparelho inválida.'),
        auth: z
          .string()
          .regex(/^[A-Za-z0-9_-]{22}(?:==)?$/, 'Chave do aparelho inválida.'),
      })
      .strict(),
  })
  .strict()
  .meta({ id: 'AtivarAparelhoNotificacao' });

export const situacaoAparelhoNotificacaoResponseSchema = z
  .object({ ativo: z.boolean() })
  .meta({ id: 'SituacaoAparelhoNotificacaoResponse' });
