jest.mock('@/modules/salao/contracts', () => ({
  AtualizarSalaoRequestDto: class AtualizarSalaoRequestDto {},
  SalaoAtualResponseDto: { Output: class SalaoAtualResponseDto {} },
  SalaoSetupResponseDto: { Output: class SalaoSetupResponseDto {} },
}));
jest.mock('@/modules/salao/salao.mapper', () => ({
  toSalaoAtualResponse: jest.fn(),
  toSalaoSetupResponse: jest.fn(),
}));
jest.mock('@/modules/salao/salao-consulta.service', () => ({
  SalaoConsultaService: class SalaoConsultaService {},
}));
jest.mock('@/modules/salao/salao-atualizacao.service', () => ({
  SalaoAtualizacaoService: class SalaoAtualizacaoService {},
}));

import type { TenantContext } from '@/shared/tenant-context/contracts';
import { SalaoAtualController } from '@/modules/salao/salao-atual.controller';
import { SalaoAtualizacaoService } from '@/modules/salao/salao-atualizacao.service';
import { SalaoConsultaService } from '@/modules/salao/salao-consulta.service';
import {
  toSalaoAtualResponse,
  toSalaoSetupResponse,
} from '@/modules/salao/salao.mapper';

describe('SalaoAtualController', () => {
  const buscarPorId = jest.fn();
  const buscarSetup = jest.fn();
  const atualizar = jest.fn();
  const consultaService = {
    buscarPorId,
    buscarSetup,
  } as unknown as SalaoConsultaService;
  const atualizacaoService = {
    atualizar,
  } as unknown as SalaoAtualizacaoService;
  const controller = new SalaoAtualController(
    consultaService,
    atualizacaoService,
  );
  const tenant: TenantContext = {
    salaoId: '00000000-0000-4000-8000-000000000001',
    usuarioSalaoId: '00000000-0000-4000-8000-000000000002',
  };

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('busca o salao pelo tenant autenticado e devolve a resposta mapeada', async () => {
    const salao = { id: tenant.salaoId };
    const resposta = { id: tenant.salaoId, subdominio: 'salao-da-ana' };
    buscarPorId.mockResolvedValue(salao);
    jest.mocked(toSalaoAtualResponse).mockReturnValue(resposta as never);

    await expect(controller.buscar(tenant)).resolves.toBe(resposta);
    expect(buscarPorId).toHaveBeenCalledTimes(1);
    expect(buscarPorId).toHaveBeenCalledWith(tenant.salaoId);
    expect(toSalaoAtualResponse).toHaveBeenCalledTimes(1);
    expect(toSalaoAtualResponse).toHaveBeenCalledWith(salao);
  });

  it('busca o setup do salao pelo tenant autenticado e devolve a resposta mapeada', async () => {
    const setup = {
      temProcedimentoAtivo: true,
      temDisponibilidade: false,
      temPix: false,
      subdominio: 'salao-da-ana',
    };
    const resposta = {
      tem_procedimento_ativo: true,
      tem_disponibilidade: false,
      tem_pix: false,
      subdominio: 'salao-da-ana',
    };
    buscarSetup.mockResolvedValue(setup);
    jest.mocked(toSalaoSetupResponse).mockReturnValue(resposta as never);

    await expect(controller.buscarSetup(tenant)).resolves.toBe(resposta);
    expect(buscarSetup).toHaveBeenCalledTimes(1);
    expect(buscarSetup).toHaveBeenCalledWith(tenant.salaoId);
    expect(toSalaoSetupResponse).toHaveBeenCalledTimes(1);
    expect(toSalaoSetupResponse).toHaveBeenCalledWith(setup);
  });

  it('atualiza o salao pelo tenant autenticado e devolve a resposta mapeada', async () => {
    const salaoAtualizado = { id: tenant.salaoId, nome: 'Novo Nome' };
    const resposta = { id: tenant.salaoId, nome: 'Novo Nome' };
    atualizar.mockResolvedValue(salaoAtualizado);
    jest.mocked(toSalaoAtualResponse).mockReturnValue(resposta as never);

    await expect(
      controller.atualizar(tenant, { nome: 'Novo Nome' }),
    ).resolves.toBe(resposta);
    expect(atualizar).toHaveBeenCalledWith({
      salaoId: tenant.salaoId,
      dados: { nome: 'Novo Nome' },
    });
    expect(toSalaoAtualResponse).toHaveBeenCalledWith(salaoAtualizado);
  });
});
