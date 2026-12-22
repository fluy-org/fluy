import type { SalaoSetupResponseDto } from '@fluy/schema';
import {
  listarPendenciasOperacao,
  montarTextoPendencias,
} from './primeiros-passos-utils';

describe('primeiros-passos-utils', () => {
  const setup = {
    tem_procedimento_ativo: true,
    tem_disponibilidade: true,
    pagamento_configurado: false,
  } as SalaoSetupResponseDto;

  it('considera pronto sem exigir a forma de recebimento', () => {
    expect(listarPendenciasOperacao(setup)).toEqual([]);
  });

  it('descreve tudo o que falta', () => {
    const pendencias = listarPendenciasOperacao({
      ...setup,
      tem_procedimento_ativo: false,
      tem_disponibilidade: false,
    });

    expect(montarTextoPendencias(pendencias)).toBe(
      'Falta cadastrar um procedimento e definir seus dias e horários.',
    );
  });
});
