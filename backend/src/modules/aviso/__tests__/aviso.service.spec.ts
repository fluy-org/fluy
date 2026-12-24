import { BadRequestException, NotFoundException } from '@nestjs/common';

/* eslint-disable @typescript-eslint/unbound-method -- Jest assertions inspect detached mock functions. */

jest.mock('@/modules/cliente/cliente.service', () => ({
  ClienteService: class ClienteService {},
}));

jest.mock('@/modules/salao/salao-consulta.service', () => ({
  SalaoConsultaService: class SalaoConsultaService {},
}));

import type { AvisoNotificacaoCelularService } from '@/modules/aviso/aviso-notificacao-celular.service';
import { AvisoRepository } from '@/modules/aviso/aviso.repository';
import { AvisoService } from '@/modules/aviso/aviso.service';
import type { AvisoPersistido } from '@/modules/aviso/contracts';
import { ClienteService } from '@/modules/cliente/cliente.service';
import { SalaoConsultaService } from '@/modules/salao/salao-consulta.service';

describe('AvisoService', () => {
  const repository = {
    listarCliente: jest.fn(),
    listarUsuarioSalao: jest.fn(),
    buscarCliente: jest.fn(),
    buscarUsuarioSalao: jest.fn(),
    reconhecerCliente: jest.fn(),
    reconhecerUsuarioSalao: jest.fn(),
    reconhecerTodosUsuarioSalao: jest.fn(),
    criarParaCliente: jest.fn(),
    criarParaUsuarioSalao: jest.fn(),
    criarParaSalao: jest.fn(),
    possuiUsuarioSalao: jest.fn(),
  } as unknown as AvisoRepository;
  const clienteService = {
    resolverSessaoPublica: jest.fn(),
    pertenceAoSalao: jest.fn(),
  } as unknown as ClienteService;
  const salaoConsultaService = {
    obterFusoHorario: jest.fn(),
  } as unknown as SalaoConsultaService;
  const notificar = jest.fn();
  const service = new AvisoService(
    repository,
    clienteService,
    salaoConsultaService,
    { notificar } as unknown as AvisoNotificacaoCelularService,
  );

  const avisoPendente = {
    id: 'aviso-1',
    salao_id: 'salao-1',
    cliente_id: 'cliente-1',
    usuario_salao_id: null,
    agendamento_id: null,
    lembrete_id: null,
    tipo: 'agendamento_remarcado',
    titulo: 'Agendamento alterado',
    mensagem: 'Confira o novo horário.',
    criado_em: new Date('2026-10-05T12:00:00.000Z'),
    reconhecido_em: null,
  } satisfies AvisoPersistido;

  beforeEach(() => {
    jest.resetAllMocks();
    jest
      .spyOn(salaoConsultaService, 'obterFusoHorario')
      .mockResolvedValue('America/Sao_Paulo');
  });

  it('resolve a sessão pública e lista somente no salão e cliente corretos', async () => {
    jest.spyOn(clienteService, 'resolverSessaoPublica').mockResolvedValue({
      cliente: { id: 'cliente-1' },
      sessao: { id: 'sessao-1' },
      verificada: true,
    } as never);
    jest.spyOn(repository, 'listarCliente').mockResolvedValue([]);

    await service.listarPublicamente({
      salaoId: 'salao-1',
      credencial: 'credencial-1',
    });

    expect(clienteService.resolverSessaoPublica).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      credencial: 'credencial-1',
    });
    expect(repository.listarCliente).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      clienteId: 'cliente-1',
      offset: 0,
      limite: 21,
    });
  });

  it('lista só os avisos dos agendamentos da sessão quando ela não é verificada', async () => {
    jest.spyOn(clienteService, 'resolverSessaoPublica').mockResolvedValue({
      cliente: { id: 'cliente-1' },
      sessao: { id: 'sessao-1' },
      verificada: false,
    } as never);
    jest.spyOn(repository, 'listarCliente').mockResolvedValue([]);

    await service.listarPublicamente({
      salaoId: 'salao-1',
      credencial: 'credencial-1',
    });

    expect(repository.listarCliente).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      clienteId: 'cliente-1',
      sessaoClienteId: 'sessao-1',
      offset: 0,
      limite: 21,
    });
  });

  it('não deixa a sessão não verificada reconhecer aviso de outro agendamento', async () => {
    jest.spyOn(clienteService, 'resolverSessaoPublica').mockResolvedValue({
      cliente: { id: 'cliente-1' },
      sessao: { id: 'sessao-1' },
      verificada: false,
    } as never);
    jest.spyOn(repository, 'buscarCliente').mockResolvedValue(undefined);

    await expect(
      service.reconhecerPublicamente({
        id: 'aviso-1',
        salaoId: 'salao-1',
        credencial: 'credencial-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(repository.buscarCliente).toHaveBeenCalledWith({
      id: 'aviso-1',
      salaoId: 'salao-1',
      clienteId: 'cliente-1',
      sessaoClienteId: 'sessao-1',
    });
    expect(repository.reconhecerCliente).not.toHaveBeenCalled();
  });

  it('não consulta avisos quando a sessão pública não existe', async () => {
    jest
      .spyOn(clienteService, 'resolverSessaoPublica')
      .mockResolvedValue(undefined);

    await expect(
      service.listarPublicamente({
        salaoId: 'salao-1',
        credencial: 'credencial-invalida',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(repository.listarCliente).not.toHaveBeenCalled();
  });

  it('rejeita cursor inválido antes de consultar o banco', async () => {
    await expect(
      service.listarUsuarioSalao({
        salaoId: 'salao-1',
        usuarioSalaoId: 'usuario-1',
        cursor: 'cursor-invalido',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repository.listarUsuarioSalao).not.toHaveBeenCalled();
  });

  it('não reconhece aviso pertencente a outro destinatário', async () => {
    jest.spyOn(repository, 'buscarCliente').mockResolvedValue(undefined);

    await expect(
      service.reconhecerCliente({
        id: 'aviso-1',
        salaoId: 'salao-1',
        clienteId: 'cliente-2',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(repository.reconhecerCliente).not.toHaveBeenCalled();
  });

  it('mantém o reconhecimento idempotente', async () => {
    const avisoReconhecido = {
      ...avisoPendente,
      reconhecido_em: new Date('2026-10-05T13:00:00.000Z'),
    };
    jest.spyOn(repository, 'buscarCliente').mockResolvedValue(avisoReconhecido);

    const resultado = await service.reconhecerCliente({
      id: 'aviso-1',
      salaoId: 'salao-1',
      clienteId: 'cliente-1',
    });

    expect(resultado).toBe(avisoReconhecido);
    expect(repository.reconhecerCliente).not.toHaveBeenCalled();
  });

  it('valida o cliente no salão antes de criar o aviso', async () => {
    jest.spyOn(clienteService, 'pertenceAoSalao').mockResolvedValue(true);
    jest.spyOn(repository, 'criarParaCliente').mockResolvedValue(avisoPendente);

    await service.criarParaCliente({
      salaoId: 'salao-1',
      clienteId: 'cliente-1',
      tipo: avisoPendente.tipo,
      titulo: avisoPendente.titulo,
      mensagem: avisoPendente.mensagem,
    });

    expect(clienteService.pertenceAoSalao).toHaveBeenCalledWith({
      id: 'cliente-1',
      salaoId: 'salao-1',
    });
  });

  it('não cria aviso para cliente de outro salão', async () => {
    jest.spyOn(clienteService, 'pertenceAoSalao').mockResolvedValue(false);

    await expect(
      service.criarParaCliente({
        salaoId: 'salao-1',
        clienteId: 'cliente-de-outro-salao',
        tipo: avisoPendente.tipo,
        titulo: avisoPendente.titulo,
        mensagem: avisoPendente.mensagem,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.criarParaCliente).not.toHaveBeenCalled();
  });

  it('delega a criação do aviso para todos os usuários do salão', async () => {
    jest.spyOn(repository, 'criarParaSalao').mockResolvedValue([]);

    await service.criarParaSalao({
      salaoId: 'salao-1',
      tipo: 'lembrete_vencido',
      titulo: 'Lembrete de Ana',
      mensagem: 'Ligar para Ana.',
      lembreteId: 'lembrete-1',
    });

    expect(repository.criarParaSalao).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      tipo: 'lembrete_vencido',
      titulo: 'Lembrete de Ana',
      mensagem: 'Ligar para Ana.',
      lembreteId: 'lembrete-1',
    });
  });

  it('notifica o celular só dos avisos inseridos, com o destino fora do aviso', async () => {
    const inseridos = [{ ...avisoPendente, usuario_salao_id: 'usuario-1' }];
    jest.spyOn(repository, 'criarParaSalao').mockResolvedValue(inseridos);

    await service.criarParaSalao({
      salaoId: 'salao-1',
      tipo: 'lembrete_vencido',
      titulo: 'Lembrete de Ana',
      mensagem: 'Ligar para Ana.',
      lembreteId: 'lembrete-1',
      agendamentoDestinoId: 'agendamento-1',
    });

    expect(repository.criarParaSalao).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      tipo: 'lembrete_vencido',
      titulo: 'Lembrete de Ana',
      mensagem: 'Ligar para Ana.',
      lembreteId: 'lembrete-1',
    });
    expect(notificar).toHaveBeenCalledWith({
      avisos: inseridos,
      agendamentoDestinoId: 'agendamento-1',
    });
  });

  it('devolve o aviso sem esperar a notificação no celular', async () => {
    jest.spyOn(repository, 'criarParaSalao').mockResolvedValue([avisoPendente]);
    notificar.mockReturnValue(new Promise(() => undefined));

    await expect(
      service.criarParaSalao({
        salaoId: 'salao-1',
        tipo: 'novo_agendamento_salao',
        titulo: 'Novo agendamento',
        mensagem: 'Ana agendou Corte.',
      }),
    ).resolves.toEqual([avisoPendente]);
  });

  it('reconhece todos os avisos pendentes filtrando por salão e usuário', async () => {
    jest.spyOn(repository, 'reconhecerTodosUsuarioSalao').mockResolvedValue(4);

    const total = await service.reconhecerTodosUsuarioSalao({
      salaoId: 'salao-1',
      usuarioSalaoId: 'usuario-1',
    });

    expect(total).toBe(4);
    expect(repository.reconhecerTodosUsuarioSalao).toHaveBeenCalledWith({
      salaoId: 'salao-1',
      usuarioSalaoId: 'usuario-1',
    });
  });
});
