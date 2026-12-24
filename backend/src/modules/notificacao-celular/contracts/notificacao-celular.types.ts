import type {
  AtualizarPreferenciasNotificacaoDto,
  PreferenciasNotificacaoResponseDto,
  aparelhoNotificacao,
  preferenciaNotificacao,
} from '@fluy/schema';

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

export type AparelhoNotificacaoPersistido =
  typeof aparelhoNotificacao.$inferSelect;

export type PreferenciaNotificacaoPersistida =
  typeof preferenciaNotificacao.$inferSelect;

export type EscopoNotificacaoCelular = {
  salaoId: string;
  usuarioSalaoId: string;
};

export type AparelhoNotificacaoInput = EscopoNotificacaoCelular & {
  endereco: string;
};

export type AtivarAparelhoNotificacaoInput = AparelhoNotificacaoInput & {
  chaves: { p256dh: string; auth: string };
};

export type AtualizarPreferenciasNotificacaoInput = EscopoNotificacaoCelular & {
  dados: AtualizarPreferenciasNotificacaoDto;
};

export type PreferenciasNotificacao = PreferenciasNotificacaoResponseDto;

export type NotificacaoCelularResultado = {
  chavePublica: string | null;
  preferencias: PreferenciasNotificacao;
};
