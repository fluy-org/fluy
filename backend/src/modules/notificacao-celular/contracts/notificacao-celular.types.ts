export type ConteudoNotificacaoCelular = {
  titulo: string;
  mensagem: string;
  // Caminho do painel aberto ao tocar, começando com `/painel/`.
  rota: string;
  // Notificação nova com o mesmo marcador substitui a anterior no aparelho.
  marcador?: string;
  validadeSegundos: number;
};

export type EnviarNotificacaoCelularInput = {
  salaoId: string;
  usuarioSalaoId: string;
  conteudo: ConteudoNotificacaoCelular;
};
