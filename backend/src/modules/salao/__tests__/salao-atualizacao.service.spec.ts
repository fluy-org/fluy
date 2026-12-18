import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { SalaoAtualizacaoService } from '@/modules/salao/salao-atualizacao.service';
import type { SalaoRepository } from '@/modules/salao/salao.repository';
import type { SalaoConsultado } from '@/modules/salao/contracts';

const SALAO_BASE: SalaoConsultado = {
  id: 'salao-1',
  nome: 'Salão da Maria',
  subdominio: 'salao-da-maria',
  contato_whatsapp: '+5511999999999',
  endereco: 'Rua das Flores, 100 · Centro · São Paulo/SP',
  cep: '01001000',
  logradouro: 'Rua das Flores',
  numero: '100',
  complemento: null,
  bairro: 'Centro',
  cidade: 'São Paulo',
  uf: 'SP',
  fuso_horario: 'America/Sao_Paulo',
  criado_em: new Date('2026-01-01T10:00:00.000Z'),
};

function criarRepositoryMock() {
  return {
    buscarPorId: jest.fn<Promise<SalaoConsultado | undefined>, [string]>(),
    buscarSetup: jest.fn(),
    subdominioEmUsoPorOutro: jest.fn<
      Promise<boolean>,
      [{ subdominio: string; salaoId: string }]
    >(),
    atualizar: jest.fn<
      Promise<SalaoConsultado | undefined>,
      [{ salaoId: string; dados: Record<string, unknown> }]
    >(),
  };
}

describe('SalaoAtualizacaoService', () => {
  it('atualiza dados do salão filtrando por salaoId e recompõe endereço formatado', async () => {
    const repository = criarRepositoryMock();
    repository.buscarPorId.mockResolvedValue(SALAO_BASE);
    repository.subdominioEmUsoPorOutro.mockResolvedValue(false);

    const salaoAtualizado: SalaoConsultado = {
      ...SALAO_BASE,
      nome: 'Studio Maria',
      numero: '250',
      complemento: 'Sala 2',
      endereco: 'Rua das Flores, 250, Sala 2 · Centro · São Paulo/SP',
    };
    repository.atualizar.mockResolvedValue(salaoAtualizado);

    const service = new SalaoAtualizacaoService(
      repository as unknown as SalaoRepository,
    );

    const resultado = await service.atualizar({
      salaoId: 'salao-1',
      dados: {
        nome: 'Studio Maria',
        numero: '250',
        complemento: 'Sala 2',
      },
    });

    expect(repository.buscarPorId).toHaveBeenCalledWith('salao-1');
    expect(repository.atualizar).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      dados: expect.objectContaining({
        nome: 'Studio Maria',
        numero: '250',
        complemento: 'Sala 2',
        endereco: 'Rua das Flores, 250, Sala 2 · Centro · São Paulo/SP',
      }),
    });
    expect(resultado).toEqual(salaoAtualizado);
  });

  it('lança NotFoundException quando o salão não existe', async () => {
    const repository = criarRepositoryMock();
    repository.buscarPorId.mockResolvedValue(undefined);

    const service = new SalaoAtualizacaoService(
      repository as unknown as SalaoRepository,
    );

    await expect(
      service.atualizar({
        salaoId: 'salao-inexistente',
        dados: { nome: 'Novo Nome' },
      }),
    ).rejects.toThrow(new NotFoundException('Salão não encontrado.'));
  });

  it('lança ConflictException com mensagem amigável quando subdomínio já está em uso', async () => {
    const repository = criarRepositoryMock();
    repository.buscarPorId.mockResolvedValue(SALAO_BASE);
    repository.subdominioEmUsoPorOutro.mockResolvedValue(true);

    const service = new SalaoAtualizacaoService(
      repository as unknown as SalaoRepository,
    );

    await expect(
      service.atualizar({
        salaoId: 'salao-1',
        dados: { subdominio: 'outro-salao' },
      }),
    ).rejects.toThrow(new ConflictException('Este link já está em uso.'));
    expect(repository.atualizar).not.toHaveBeenCalled();
  });

  it('traduz violação de unicidade do banco (23505) para ConflictException amigável', async () => {
    const repository = criarRepositoryMock();
    repository.buscarPorId.mockResolvedValue(SALAO_BASE);
    repository.subdominioEmUsoPorOutro.mockResolvedValue(false);
    // Formato real: o Drizzle envolve o erro do driver.
    repository.atualizar.mockRejectedValue(
      new Error('Failed query', {
        cause: { code: '23505', constraint: 'salao_subdominio_unique' },
      }),
    );

    const service = new SalaoAtualizacaoService(
      repository as unknown as SalaoRepository,
    );

    await expect(
      service.atualizar({
        salaoId: 'salao-1',
        dados: { subdominio: 'concorrente' },
      }),
    ).rejects.toThrow(new ConflictException('Este link já está em uso.'));
  });

  it('não verifica conflito quando o subdomínio não mudou', async () => {
    const repository = criarRepositoryMock();
    repository.buscarPorId.mockResolvedValue(SALAO_BASE);
    repository.atualizar.mockResolvedValue(SALAO_BASE);

    const service = new SalaoAtualizacaoService(
      repository as unknown as SalaoRepository,
    );

    await service.atualizar({
      salaoId: 'salao-1',
      dados: { subdominio: SALAO_BASE.subdominio },
    });

    expect(repository.subdominioEmUsoPorOutro).not.toHaveBeenCalled();
  });

  it('lança BadRequestException ao atualizar parcialmente endereço de salão legado incompleto', async () => {
    const repository = criarRepositoryMock();
    repository.buscarPorId.mockResolvedValue({
      ...SALAO_BASE,
      cep: null,
      logradouro: null,
      numero: null,
      bairro: null,
      cidade: null,
      uf: null,
    });

    const service = new SalaoAtualizacaoService(
      repository as unknown as SalaoRepository,
    );

    await expect(
      service.atualizar({
        salaoId: 'salao-1',
        dados: { cep: '01001000', logradouro: 'Rua Nova' },
      }),
    ).rejects.toThrow(BadRequestException);
    expect(repository.atualizar).not.toHaveBeenCalled();
  });

  it('aplica trim nos campos textuais ao atualizar', async () => {
    const repository = criarRepositoryMock();
    repository.buscarPorId.mockResolvedValue(SALAO_BASE);
    repository.atualizar.mockResolvedValue(SALAO_BASE);

    const service = new SalaoAtualizacaoService(
      repository as unknown as SalaoRepository,
    );

    await service.atualizar({
      salaoId: 'salao-1',
      dados: { nome: '  Studio Maria  ', numero: ' 200 ' },
    });

    expect(repository.atualizar).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      dados: expect.objectContaining({
        nome: 'Studio Maria',
        numero: '200',
      }),
    });
  });
});
