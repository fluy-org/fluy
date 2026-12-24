jest.mock('@/modules/procedimento/procedimento.mapper', () => ({
  toProcedimentoPublicoResponse: jest.fn(),
}));

jest.mock('@/modules/procedimento/procedimento.service', () => ({
  ProcedimentoService: class ProcedimentoService {},
}));

import { HEADERS_METADATA } from '@nestjs/common/constants';
import type { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import type { Env } from '@/config/env.schema';
import type { ProcedimentoService } from '@/modules/procedimento/procedimento.service';
import { ProcedimentoPublicoController } from '@/modules/procedimento/procedimento-publico.controller';
import { toProcedimentoPublicoResponse } from '@/modules/procedimento/procedimento.mapper';

describe('ProcedimentoPublicoController', () => {
  const listarAtivos = jest.fn();
  const obterImagemPublica = jest.fn();
  const service = {
    listarAtivos,
    obterImagemPublica,
  } as unknown as ProcedimentoService;
  const config = {
    get: jest.fn().mockReturnValue('https://api.fluy.test'),
  } as unknown as ConfigService<Env, true>;
  const controller = new ProcedimentoPublicoController(service, config);

  beforeEach(() => jest.clearAllMocks());

  it('lista o catálogo somente para o salão resolvido no path', async () => {
    const procedimento = { id: 'procedimento-1' };
    const resposta = { id: 'procedimento-1', nome: 'Corte' };
    listarAtivos.mockResolvedValue([procedimento]);
    jest
      .mocked(toProcedimentoPublicoResponse)
      .mockReturnValue(resposta as never);

    await expect(
      controller.listarPorSubdominio({
        salaoId: 'salao-do-path',
        usuarioSalaoId: null,
      }),
    ).resolves.toEqual([resposta]);

    expect(listarAtivos).toHaveBeenCalledWith('salao-do-path');
    expect(toProcedimentoPublicoResponse).toHaveBeenCalledWith({
      procedimento,
      apiPublicUrl: 'https://api.fluy.test',
    });
  });

  it('guarda no celular a foto encontrada', async () => {
    const setHeader = jest.fn();
    obterImagemPublica.mockResolvedValue({
      arquivo: { mime_type: 'image/jpeg' },
      objeto: { body: Buffer.from('foto') },
    });

    await controller.obterImagem('salao', 'procedimento', {
      setHeader,
    } as unknown as Response);

    expect(setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'public, max-age=604800',
    );
  });

  it('não guarda no celular a falha ao buscar a foto', async () => {
    const setHeader = jest.fn();
    obterImagemPublica.mockRejectedValue(new Error('armazenamento fora do ar'));

    await expect(
      controller.obterImagem('salao', 'procedimento', {
        setHeader,
      } as unknown as Response),
    ).rejects.toThrow('armazenamento fora do ar');

    expect(setHeader).not.toHaveBeenCalled();
    expect(
      Reflect.getMetadata(
        HEADERS_METADATA,
        // eslint-disable-next-line @typescript-eslint/unbound-method
        ProcedimentoPublicoController.prototype.obterImagem,
      ),
    ).toBeUndefined();
  });
});
