import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  CriarAgendamentoPublicoDto,
  IniciarPagamentoPixDto,
} from '@fluy/schema';
import type { Env } from '@/config/env.schema';
import { AgendamentoPublicoService } from '@/modules/agendamento/agendamento-publico.service';
import { ClienteService } from '@/modules/cliente/cliente.service';
import { PagamentoService } from '@/modules/pagamento/pagamento.service';
import { RecebimentoPixService } from '@/modules/salao-configuracao/recebimento-pix.service';

@Injectable()
export class PagamentoPublicoService {
  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly cliente: ClienteService,
    private readonly agendamento: AgendamentoPublicoService,
    private readonly pagamento: PagamentoService,
    private readonly recebimentoPix: RecebimentoPixService,
  ) {}

  async consultarCheckout(salaoId: string) {
    this.exigirProvedor();
    const recebimento = await this.obterRecebimentoPix(salaoId);
    return { nome_recebedor: recebimento.pix_nome_recebedor! };
  }

  async listarInstituicoes(salaoId: string) {
    this.exigirProvedor();
    await this.obterRecebimentoPix(salaoId);
    return this.pagamento.listarInstituicoes();
  }

  async reservar(input: {
    salaoId: string;
    dados: CriarAgendamentoPublicoDto;
  }) {
    this.exigirProvedor();
    await this.obterRecebimentoPix(input.salaoId);
    return this.agendamento.reservar(input);
  }

  async iniciar(input: {
    salaoId: string;
    agendamentoId: string;
    dados: IniciarPagamentoPixDto;
  }) {
    this.exigirProvedor();
    const cliente = await this.resolverCliente({
      salaoId: input.salaoId,
      credencial: input.dados.credencial,
    });
    if (this.agendamento.buscarDetalhe) {
      await this.agendamento.buscarDetalhe({
        id: input.agendamentoId,
        salaoId: input.salaoId,
        dados: { credencial: input.dados.credencial },
      });
    }
    const escopo = {
      salaoId: input.salaoId,
      clienteId: cliente.id,
      agendamentoId: input.agendamentoId,
    };
    await this.pagamento.iniciar({
      ...escopo,
      modalidade: input.dados.modalidade,
      ...(input.dados.pagador ? { pagador: input.dados.pagador } : {}),
    });
    return this.pagamento.consultar({ ...escopo, sincronizar: false });
  }

  async consultar(input: {
    salaoId: string;
    agendamentoId: string;
    credencial: string;
  }) {
    this.exigirProvedor();
    const cliente = await this.resolverCliente(input);
    if (this.agendamento.buscarDetalhe) {
      await this.agendamento.buscarDetalhe({
        id: input.agendamentoId,
        salaoId: input.salaoId,
        dados: { credencial: input.credencial },
      });
    }
    return this.pagamento.consultar({
      salaoId: input.salaoId,
      clienteId: cliente.id,
      agendamentoId: input.agendamentoId,
    });
  }

  private exigirProvedor() {
    if (this.config.get('PAYMENT_PROVIDER', { infer: true }) === 'disabled') {
      throw new ServiceUnavailableException('Pagamento online indisponível.');
    }
  }

  private async obterRecebimentoPix(salaoId: string) {
    try {
      const { configuracao } =
        await this.recebimentoPix.buscarPagamentos(salaoId);
      if (
        !configuracao.receber_pelo_site ||
        !configuracao.pix_chave ||
        !configuracao.pix_tipo_chave ||
        !configuracao.pix_nome_recebedor ||
        !configuracao.pix_atualizado_em
      ) {
        throw new ServiceUnavailableException('Pagamento online indisponível.');
      }
      return configuracao;
    } catch {
      throw new ServiceUnavailableException('Pagamento online indisponível.');
    }
  }

  private async resolverCliente(input: {
    salaoId: string;
    credencial: string;
  }) {
    const sessao = await this.cliente.resolverSessaoPublica(input);
    if (!sessao)
      throw new NotFoundException(
        'Sua identificação não foi encontrada neste aparelho. Informe seu nome e WhatsApp novamente.',
      );
    return sessao.cliente ?? (sessao as any);
  }
}
