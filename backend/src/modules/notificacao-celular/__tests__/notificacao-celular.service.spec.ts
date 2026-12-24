import {
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PREFERENCIAS_NOTIFICACAO_PADRAO } from '@fluy/schema';
import type { NotificacaoCelularRepository } from '@/modules/notificacao-celular/notificacao-celular.repository';
import { NotificacaoCelularService } from '@/modules/notificacao-celular/notificacao-celular.service';
import type { PushProvider } from '@/shared/push/contracts';

jest.mock(
  '@/modules/notificacao-celular/notificacao-celular.repository',
  () => ({ NotificacaoCelularRepository: class {} }),
);

describe('NotificacaoCelularService', () => {
  const repository = {
    buscarPreferencias: jest.fn(),
    atualizarPreferencias: jest.fn(),
    substituirAparelho: jest.fn(),
    possuiAparelho: jest.fn(),
    removerAparelho: jest.fn(),
  };
  const criarService = (chavePublica: string | null = 'publica') =>
    new NotificacaoCelularService(
      repository as unknown as NotificacaoCelularRepository,
      { chavePublica } as PushProvider,
    );
  const escopo = { salaoId: 'salao-1', usuarioSalaoId: 'usuario-1' };
  const aparelho = {
    ...escopo,
    endereco: 'https://fcm.googleapis.com/secreto',
    chaves: { p256dh: 'p', auth: 'a' },
  };

  beforeEach(() => jest.resetAllMocks());

  it('usa as opções padrão de quem nunca mexeu e avisa quando não há chaves', async () => {
    await expect(criarService(null).buscar(escopo)).resolves.toEqual({
      chavePublica: null,
      preferencias: PREFERENCIAS_NOTIFICACAO_PADRAO,
    });
    expect(repository.buscarPreferencias).toHaveBeenCalledWith(escopo);
  });

  it('recusa ativar sem as chaves VAPID', async () => {
    await expect(
      criarService(null).ativarAparelho(aparelho),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(repository.substituirAparelho).not.toHaveBeenCalled();
  });

  it('ativa, consulta e desativa sempre com o salão e a conta atuais', async () => {
    repository.possuiAparelho.mockResolvedValue(false);
    const service = criarService();

    await service.ativarAparelho(aparelho);
    await expect(service.possuiAparelho(aparelho)).resolves.toBe(false);
    await service.desativarAparelho(aparelho);

    for (const metodo of [
      repository.substituirAparelho,
      repository.possuiAparelho,
      repository.removerAparelho,
    ]) {
      expect(metodo).toHaveBeenCalledWith(aparelho);
    }
  });

  it('não deixa o endereço do aparelho chegar ao log pelo erro do banco', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    repository.substituirAparelho.mockRejectedValue(
      Object.assign(new Error(`params: ${aparelho.endereco}`), {
        cause: { code: '23503' },
      }),
    );

    const falha = await criarService()
      .ativarAparelho(aparelho)
      .catch((erro: unknown) => erro);

    expect(falha).toBeInstanceOf(InternalServerErrorException);
    expect(String((falha as Error).stack)).not.toContain('secreto');
    expect(JSON.stringify(error.mock.calls)).toContain('23503');
    expect(JSON.stringify(error.mock.calls)).not.toContain('secreto');
  });

  it('não atualiza opções de usuário fora do salão', async () => {
    repository.atualizarPreferencias.mockResolvedValue(undefined);

    await expect(
      criarService().atualizarPreferencias({
        ...escopo,
        dados: { cancelamentos: false },
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
