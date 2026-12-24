// O servidor faz POST neste endereço, que vem do navegador. Fora desta lista,
// qualquer pessoa logada faria a API chamar a URL que quisesse.
export const HOSTS_SERVICO_PUSH = [
  'fcm.googleapis.com',
  'jmt17.google.com',
  'web.push.apple.com',
  'updates.push.services.mozilla.com',
] as const;

export const SUFIXOS_HOST_SERVICO_PUSH = [
  '.push.apple.com',
  '.push.services.mozilla.com',
  '.notify.windows.com',
] as const;

export const ENDERECO_APARELHO_TAMANHO_MAX = 2048;
