import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AvisoRepository } from '@/modules/aviso/aviso.repository';
import { AvisoNotificacaoCelularService } from '@/modules/aviso/aviso-notificacao-celular.service';
import { TAMANHO_PAGINA_AVISOS } from '@/modules/aviso/aviso-data';
import type {
  AvisoPersistido,
  BuscarAvisoClienteInput,
  BuscarAvisoUsuarioSalaoInput,
  CriarAvisoClienteInput,
  CriarAvisoSalaoInput,
  CriarAvisoUsuarioSalaoInput,
  EscopoAvisoCliente,
  EscopoAvisoUsuarioSalao,
  ListaAvisosResultado,
  ListarAvisosClienteInput,
  ListarAvisosUsuarioSalaoInput,
} from '@/modules/aviso/contracts';
import { ClienteService } from '@/modules/cliente/cliente.service';
import { SalaoConsultaService } from '@/modules/salao/salao-consulta.service';
import {
  decodificarCursorPagina,
  montarPagina,
} from '@/shared/paginacao/paginacao.utils';

@Injectable()
export class AvisoService {
  constructor(
    private readonly avisoRepository: AvisoRepository,
    private readonly clienteService: ClienteService,
    private readonly salaoConsultaService: SalaoConsultaService,
    private readonly avisoNotificacaoCelularService: AvisoNotificacaoCelularService,
  ) {}

  async listarCliente({
    cursor,
    ...escopo
  }: ListarAvisosClienteInput): Promise<ListaAvisosResultado> {
    const offset = this.resolverOffset(cursor);
    const [fusoHorario, linhas] = await Promise.all([
      this.salaoConsultaService.obterFusoHorario(escopo.salaoId),
      this.avisoRepository.listarCliente({
        ...escopo,
        offset,
        limite: TAMANHO_PAGINA_AVISOS + 1,
      }),
    ]);

    return {
      ...montarPagina({
        linhas,
        offset,
        tamanho: TAMANHO_PAGINA_AVISOS,
      }),
      fusoHorario,
    };
  }

  async listarPublicamente({
    salaoId,
    credencial,
    cursor,
  }: {
    salaoId: string;
    credencial: string;
    cursor?: string;
  }): Promise<ListaAvisosResultado> {
    const escopo = await this.resolverEscopoPublico({ salaoId, credencial });

    return this.listarCliente({ ...escopo, cursor });
  }

  async listarUsuarioSalao({
    cursor,
    ...escopo
  }: ListarAvisosUsuarioSalaoInput): Promise<ListaAvisosResultado> {
    const offset = this.resolverOffset(cursor);
    const [fusoHorario, linhas] = await Promise.all([
      this.salaoConsultaService.obterFusoHorario(escopo.salaoId),
      this.avisoRepository.listarUsuarioSalao({
        ...escopo,
        offset,
        limite: TAMANHO_PAGINA_AVISOS + 1,
      }),
    ]);

    return {
      ...montarPagina({
        linhas,
        offset,
        tamanho: TAMANHO_PAGINA_AVISOS,
      }),
      fusoHorario,
    };
  }

  async reconhecerCliente(
    input: BuscarAvisoClienteInput,
  ): Promise<AvisoPersistido> {
    const aviso = await this.avisoRepository.buscarCliente(input);

    if (!aviso) {
      throw new NotFoundException('Aviso não encontrado.');
    }

    if (aviso.reconhecido_em) {
      return aviso;
    }

    return (
      (await this.avisoRepository.reconhecerCliente(input)) ??
      (await this.avisoRepository.buscarCliente(input)) ??
      aviso
    );
  }

  async reconhecerPublicamente({
    id,
    salaoId,
    credencial,
  }: {
    id: string;
    salaoId: string;
    credencial: string;
  }): Promise<AvisoPersistido> {
    const escopo = await this.resolverEscopoPublico({ salaoId, credencial });

    return this.reconhecerCliente({ ...escopo, id });
  }

  async reconhecerUsuarioSalao(
    input: BuscarAvisoUsuarioSalaoInput,
  ): Promise<AvisoPersistido> {
    const aviso = await this.avisoRepository.buscarUsuarioSalao(input);

    if (!aviso) {
      throw new NotFoundException('Aviso não encontrado.');
    }

    if (aviso.reconhecido_em) {
      return aviso;
    }

    return (
      (await this.avisoRepository.reconhecerUsuarioSalao(input)) ??
      (await this.avisoRepository.buscarUsuarioSalao(input)) ??
      aviso
    );
  }

  reconhecerTodosUsuarioSalao(input: EscopoAvisoUsuarioSalao): Promise<number> {
    return this.avisoRepository.reconhecerTodosUsuarioSalao(input);
  }

  async criarParaCliente(
    input: CriarAvisoClienteInput,
  ): Promise<AvisoPersistido> {
    // Cliente inativada ainda pode ter horário para cancelar ou remarcar.
    const pertenceAoSalao = await this.clienteService.pertenceAoSalao({
      id: input.clienteId,
      salaoId: input.salaoId,
    });

    if (!pertenceAoSalao) {
      throw new NotFoundException('Cliente não encontrado.');
    }

    return this.avisoRepository.criarParaCliente(input);
  }

  async criarParaUsuarioSalao(
    input: CriarAvisoUsuarioSalaoInput,
  ): Promise<AvisoPersistido> {
    const pertenceAoSalao = await this.avisoRepository.possuiUsuarioSalao({
      salaoId: input.salaoId,
      usuarioSalaoId: input.usuarioSalaoId,
    });

    if (!pertenceAoSalao) {
      throw new NotFoundException('Usuário do salão não encontrado.');
    }

    return this.avisoRepository.criarParaUsuarioSalao(input);
  }

  async criarParaSalao({
    agendamentoDestinoId,
    ...input
  }: CriarAvisoSalaoInput): Promise<AvisoPersistido[]> {
    const avisos = await this.avisoRepository.criarParaSalao(input);

    // Sem `await`: um serviço de push lento não pode segurar o agendamento, o
    // cancelamento nem o pagamento que gerou o aviso.
    void this.avisoNotificacaoCelularService.notificar({
      avisos,
      agendamentoDestinoId,
    });

    return avisos;
  }

  private resolverOffset(cursor: string | undefined): number {
    if (cursor === undefined) {
      return 0;
    }

    const offset = decodificarCursorPagina({ cursor });

    if (offset === undefined) {
      throw new BadRequestException('Cursor de paginação inválido.');
    }

    return offset;
  }

  private async resolverSessao({
    salaoId,
    credencial,
  }: {
    salaoId: string;
    credencial: string;
  }) {
    const sessao = await this.clienteService.resolverSessaoPublica({
      salaoId,
      credencial,
    });

    if (!sessao) {
      throw new NotFoundException(
        'Sua identificação não foi encontrada neste aparelho. Informe seu nome e WhatsApp novamente.',
      );
    }

    return sessao;
  }

  // Quem digitou um WhatsApp já cadastrado pode não ser a dona dele: só vê os
  // avisos dos agendamentos feitos por aquela sessão.
  private async resolverEscopoPublico({
    salaoId,
    credencial,
  }: {
    salaoId: string;
    credencial: string;
  }): Promise<EscopoAvisoCliente> {
    const { cliente, sessao, verificada } = await this.resolverSessao({
      salaoId,
      credencial,
    });

    return {
      salaoId,
      clienteId: cliente.id,
      ...(verificada ? {} : { sessaoClienteId: sessao.id }),
    };
  }
}
