import {
    BadRequestException,
    ConflictException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import {
    DIAS_JANELA_RECENTE_CLIENTE,
    TAMANHO_PAGINA_AGENDAMENTOS_CLIENTE,
    TAMANHO_PAGINA_CLIENTES,
} from '@/modules/cliente/cliente-data';
import {
    decodificarCursorPagina,
    montarPagina,
} from '@/shared/paginacao/paginacao.utils';
import { ClienteRepository } from '@/modules/cliente/cliente.repository';
import type {
    AtualizarClienteInput,
    BuscarClienteInput,
    ClienteFichaResultado,
    ClientePersistido,
    CriarClienteInput,
    IdentificarClientePublicaInput,
    ListaAgendamentosClienteResultado,
    ListaClientesResultado,
    ListarAgendamentosClienteInput,
    ListarClienteInput,
    ResolverSessaoClienteInput,
    RevogarSessaoClienteInput,
    SessaoClientePublicaResultado,
} from '@/modules/cliente/contracts';
import { SalaoConsultaService } from '@/modules/salao/salao-consulta.service';
import { adicionarDiasNoInstante } from '@/shared/horario-salao/horario-salao.utils';
import { ehConflitoUnicidade } from '@/shared/database-errors/database-errors.utils';

@Injectable()
export class ClienteService {
    constructor(
        private readonly clienteRepository: ClienteRepository,
        private readonly salaoConsultaService: SalaoConsultaService,
    ) { }

    async listar({
        cursor,
        ...filtros
    }: ListarClienteInput): Promise<ListaClientesResultado> {
        const offset = this.resolverOffset(cursor);
        const agora = new Date();
        const [fusoHorario, linhas] = await Promise.all([
            this.salaoConsultaService.obterFusoHorario(filtros.salaoId),
            this.clienteRepository.listar({
                ...filtros,
                agora,
                janelaRecenteDesde: adicionarDiasNoInstante({
                    instante: agora,
                    dias: -DIAS_JANELA_RECENTE_CLIENTE,
                }),
                offset,
                limite: TAMANHO_PAGINA_CLIENTES + 1,
            }),
        ]);

        return {
            fusoHorario,
            ...montarPagina({ linhas, offset, tamanho: TAMANHO_PAGINA_CLIENTES }),
        };
    }

    async buscarFicha(input: BuscarClienteInput): Promise<ClienteFichaResultado> {
        const [fusoHorario, ficha] = await Promise.all([
            this.salaoConsultaService.obterFusoHorario(input.salaoId),
            this.clienteRepository.buscarFicha(input),
        ]);

        if (!ficha) {
            throw new NotFoundException('Cliente não encontrado.');
        }

        return { ...ficha, fusoHorario };
    }

    pertenceAoSalao(input: BuscarClienteInput): Promise<boolean> {
        return this.clienteRepository.possuiCliente(input);
    }

    async listarAgendamentos({
        cursor,
        ...escopo
    }: ListarAgendamentosClienteInput): Promise<ListaAgendamentosClienteResultado> {
        const offset = this.resolverOffset(cursor);

        const clienteExiste = await this.clienteRepository.possuiCliente(escopo);

        if (!clienteExiste) {
            throw new NotFoundException('Cliente não encontrado.');
        }

        const [fusoHorario, linhas] = await Promise.all([
            this.salaoConsultaService.obterFusoHorario(escopo.salaoId),
            this.clienteRepository.listarAgendamentos({
                ...escopo,
                offset,
                limite: TAMANHO_PAGINA_AGENDAMENTOS_CLIENTE + 1,
            }),
        ]);

        return {
            fusoHorario,
            ...montarPagina({
                linhas,
                offset,
                tamanho: TAMANHO_PAGINA_AGENDAMENTOS_CLIENTE,
            }),
        };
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

    async buscarPorId(input: BuscarClienteInput): Promise<ClientePersistido> {
        const clienteEncontrado = await this.clienteRepository.buscarPorId(input);

        if (!clienteEncontrado) {
            throw new NotFoundException('Cliente não encontrado.');
        }

        return clienteEncontrado;
    }

    async criar(input: CriarClienteInput): Promise<ClientePersistido> {
        try {
            return await this.clienteRepository.criar(input);
        } catch (error) {
            return await this.rethrowWhatsappConflict(error, {
                salaoId: input.salaoId,
                whatsapp: input.dados.whatsapp,
            });
        }
    }

    private async rethrowWhatsappConflict(
        error: unknown,
        escopo: { salaoId: string; whatsapp?: string },
    ): Promise<never> {
        if (
            ehConflitoUnicidade({ error, constraint: 'cliente_salao_whatsapp_uq' })
        ) {
            const existente = escopo.whatsapp
                ? await this.clienteRepository.buscarPorWhatsapp({
                      salaoId: escopo.salaoId,
                      whatsapp: escopo.whatsapp,
                  })
                : undefined;

            throw new ConflictException({
                message: 'Já existe uma cliente com este WhatsApp.',
                ...(existente
                    ? {
                          cliente: {
                              id: existente.id,
                              status: existente.removido_em
                                  ? 'inativa'
                                  : 'ativa',
                          },
                      }
                    : {}),
            });
        }

        throw error;
    }

    async atualizar(input: AtualizarClienteInput): Promise<ClientePersistido> {
        let clienteAtualizado: ClientePersistido | undefined;

        try {
            clienteAtualizado = await this.clienteRepository.atualizar(input);
        } catch (error) {
            return await this.rethrowWhatsappConflict(error, {
                salaoId: input.salaoId,
                whatsapp: input.dados.whatsapp,
            });
        }

        if (!clienteAtualizado) {
            throw new NotFoundException('Cliente não encontrado.');
        }

        return clienteAtualizado;
    }

    async inativar(input: BuscarClienteInput): Promise<ClientePersistido> {
        const clienteInativado = await this.clienteRepository.inativar(input);

        if (!clienteInativado) {
            throw new NotFoundException('Cliente não encontrado.');
        }

        return clienteInativado;
    }

    async reativar(input: BuscarClienteInput): Promise<ClientePersistido> {
        const clienteReativado = await this.clienteRepository.reativar(input);

        if (!clienteReativado) {
            throw new NotFoundException('Cliente inativo não encontrado.');
        }

        return clienteReativado;
    }

    resolverSessaoPublica(
        input: ResolverSessaoClienteInput,
    ): Promise<SessaoClientePublicaResultado | undefined> {
        return this.clienteRepository.resolverSessao(input);
    }

    async revogarSessaoPublica(input: RevogarSessaoClienteInput): Promise<void> {
        await this.clienteRepository.revogarSessao(input);
    }

    async identificarPublicamente(
        input: IdentificarClientePublicaInput,
    ): Promise<SessaoClientePublicaResultado> {
        const resultado = await this.clienteRepository.identificarPublicamente(input);

        if (resultado.conflitoCredencial) {
            throw new ConflictException(
                'A identificação deste dispositivo precisa ser renovada.',
            );
        }

        if (!resultado.resultado) {
            throw new InternalServerErrorException(
                'Não foi possível identificar a cliente.',
            );
        }

        return resultado.resultado;
    }
}
