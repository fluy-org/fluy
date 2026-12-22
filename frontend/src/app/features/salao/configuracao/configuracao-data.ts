import type {
  FormaPagamentoOffline,
  ModalidadeCobrancaOnline,
  TipoChavePix,
} from '@fluy/schema';
import type { AbaConfiguracao } from '@app/features/salao/configuracao/contracts';

export const ABAS_CONFIGURACAO: ReadonlyArray<{
  valor: AbaConfiguracao;
  rotulo: string;
  descricao: string;
  icone: string;
}> = [
  {
    valor: 'recebimento',
    rotulo: 'Receber',
    descricao: 'Recebimento e Pix',
    icone: 'wallet-outline',
  },
  {
    valor: 'pagina',
    rotulo: 'Link',
    descricao: 'Página de agendamento',
    icone: 'link-outline',
  },
  {
    valor: 'dados',
    rotulo: 'Dados',
    descricao: 'Dados do salão',
    icone: 'storefront-outline',
  },
  {
    valor: 'regras',
    rotulo: 'Regras',
    descricao: 'Regras de funcionamento',
    icone: 'options-outline',
  },
];

export const ROTULOS_TIPO_CHAVE_PIX: Record<TipoChavePix, string> = {
  cpf: 'CPF',
  cnpj: 'CNPJ',
  email: 'E-mail',
  telefone: 'Celular',
  aleatoria: 'Chave aleatória',
};

export const PLACEHOLDERS_TIPO_CHAVE_PIX: Record<TipoChavePix, string> = {
  cpf: '000.000.000-00',
  cnpj: '00.000.000/0000-00',
  email: 'contato@seusalao.com.br',
  telefone: '(11) 99999-9999',
  aleatoria: '00000000-0000-0000-0000-000000000000',
};

export const EXEMPLOS_TIPO_CHAVE_PIX: Record<TipoChavePix, string> = {
  cpf: 'Informe os 11 dígitos do CPF.',
  cnpj: 'Informe os 14 dígitos do CNPJ.',
  email: 'Ex.: contato@seusalao.com.br',
  telefone: 'Com DDD. Ex.: (11) 98765-4321',
  aleatoria: 'Código UUID gerado pelo seu banco.',
};

export const OPCOES_MODALIDADE_COBRANCA_ONLINE: ReadonlyArray<{
  valor: ModalidadeCobrancaOnline;
  titulo: string;
  descricao: string;
}> = [
  {
    valor: 'sinal',
    titulo: 'Só o sinal',
    descricao: 'Garante o horário agora e o restante fica para depois.',
  },
  {
    valor: 'total',
    titulo: 'Valor total',
    descricao: 'Já recebe tudo ao agendar.',
  },
  {
    valor: 'cliente_escolhe',
    titulo: 'Cliente escolhe',
    descricao: 'Mostra duas opções: só o sinal ou valor total.',
  },
];

export const OPCOES_FORMA_PAGAMENTO_OFFLINE: ReadonlyArray<{
  valor: FormaPagamentoOffline;
  titulo: string;
  rotuloCurto: string;
}> = [
  {
    valor: 'no_salao',
    titulo: 'No salão, no dia do atendimento',
    rotuloCurto: 'No salão',
  },
  {
    valor: 'whatsapp',
    titulo: 'Pelo WhatsApp, combinando com você',
    rotuloCurto: 'WhatsApp',
  },
  {
    valor: 'ambos',
    titulo: 'No salão ou pelo WhatsApp',
    rotuloCurto: 'No salão ou pelo WhatsApp',
  },
];
