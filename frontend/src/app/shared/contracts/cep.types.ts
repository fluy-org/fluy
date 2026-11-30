export type EnderecoViaCep = {
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
};

export type ResultadoBuscaCep =
  | { status: 'encontrado'; endereco: EnderecoViaCep }
  | { status: 'nao_encontrado' }
  | { status: 'erro' };
