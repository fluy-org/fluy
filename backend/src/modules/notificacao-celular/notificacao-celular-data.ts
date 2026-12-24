export const ICONE_NOTIFICACAO = '/assets/icon/fluy-icon-192.png';
// A barra de status do Android usa só a transparência: o ícone comum viraria um
// quadrado branco.
export const EMBLEMA_NOTIFICACAO = '/assets/icon/fluy-badge-96.png';

export const LIMITE_APARELHOS_POR_USUARIO = 10;

// Vale para o processo inteiro: uma leva de lembretes gera até cem avisos de
// uma vez, cada um com vários aparelhos.
export const LIMITE_ENVIOS_SIMULTANEOS = 20;

// O corpo cifrado não pode passar de 4 KB, e lembrete tem texto livre.
export const TITULO_NOTIFICACAO_TAMANHO_MAX = 100;
export const MENSAGEM_NOTIFICACAO_TAMANHO_MAX = 300;
