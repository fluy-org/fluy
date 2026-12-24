import type { AntecedenciaProximoAtendimentoMin } from '@fluy/schema';
import type { ConteudoPorSituacao, PlataformaCelular } from './contracts';

export const ROTA_NOTIFICACOES_CELULAR = '/painel/notificacoes';

export const INTERVALO_PERMISSAO_MS = 500;
export const LIMITE_PREPARO_APARELHO_MS = 10_000;
export const LIMITE_INSCRICAO_MS = 30_000;
export const LIMITE_AVISO_SAIDA_MS = 2_500;
export const LIMITE_SAIDA_MS = 3_000;

export const ROTULO_ANTECEDENCIA: Record<
  AntecedenciaProximoAtendimentoMin,
  string
> = {
  10: '10 minutos antes',
  30: '30 minutos antes',
  60: '1 hora antes',
  120: '2 horas antes',
};

export const ROTULO_PLATAFORMA: Record<PlataformaCelular, string> = {
  android: 'No Android',
  iphone: 'No iPhone',
};

export const CONTEUDO_SITUACAO: ConteudoPorSituacao = {
  desativado: {
    icone: 'phone-portrait-outline',
    tom: 'marca',
    titulo: 'Receba avisos neste aparelho',
    texto:
      'Saiba de novos agendamentos, cancelamentos e do próximo atendimento mesmo com o Fluy fechado.',
  },
  ativo: {
    icone: 'checkmark-circle-outline',
    tom: 'sucesso',
    titulo: 'Notificações ativas neste aparelho',
    texto: 'Os avisos chegam aqui mesmo com o Fluy fechado.',
  },
  negado: {
    icone: 'alert-circle-outline',
    tom: 'alerta',
    titulo: 'As notificações estão bloqueadas',
    texto:
      'Este aparelho não deixa o Fluy enviar notificações. Para liberar, siga os passos:',
  },
  'sem-suporte': {
    icone: 'alert-circle-outline',
    tom: 'alerta',
    titulo: 'Este navegador não recebe notificações',
    texto:
      'No Android ou no computador, abra o Fluy no Chrome atualizado, fora da janela anônima. No iPhone, é preciso ter o iOS 16.4 ou mais novo.',
  },
  'iphone-sem-instalar': {
    icone: 'phone-portrait-outline',
    tom: 'marca',
    titulo: 'Adicione o Fluy à Tela de Início',
    texto:
      'No iPhone e no iPad, as notificações só funcionam com o Fluy aberto pelo ícone:',
  },
  indisponivel: {
    icone: 'time-outline',
    tom: 'marca',
    titulo: 'Ainda não disponível',
    texto:
      'As notificações no celular ainda não estão disponíveis. Enquanto isso, acompanhe tudo pelo sino.',
  },
  'nao-pronto': {
    icone: 'time-outline',
    tom: 'alerta',
    titulo: 'O Fluy ainda está se preparando',
    texto:
      'Este aparelho ainda não está pronto para receber notificações. Espere alguns segundos e tente de novo.',
  },
};
