import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { normalizarChavePix, validarChavePixPorTipo } from '@fluy/schema';
import type { Env } from '@/config/env.schema';
import { RecebimentoPixRepository } from '@/modules/salao-configuracao/recebimento-pix.repository';
import type {
  DadosAtualizarPagamentosSalao,
  DadosRecebimentoPix,
  PagamentosSalaoResultado,
} from '@/modules/salao-configuracao/contracts';
import {
  avaliarPagamentoOnlineDisponivel,
  temPixCompleto,
} from '@/modules/salao-configuracao/pagamento-regra.utils';

@Injectable()
export class RecebimentoPixService {
  constructor(
    private readonly repository: RecebimentoPixRepository,
    @Optional() private readonly config?: ConfigService<Env, true>,
  ) {}

  provedorPagamentoAtivo(): boolean {
    return this.config?.get('PAYMENT_PROVIDER', { infer: true }) !== 'disabled';
  }

  async verificarPagamentoOnlineDisponivel(salaoId: string): Promise<boolean> {
    if (!this.provedorPagamentoAtivo()) {
      return false;
    }

    const configuracao = await this.repository.buscar(salaoId);
    return avaliarPagamentoOnlineDisponivel({
      configuracao,
      provedorAtivo: true,
    });
  }

  async buscar(salaoId: string) {
    const configuracao = await this.repository.buscar(salaoId);
    if (!temPixCompleto(configuracao)) {
      throw new NotFoundException('Recebimento Pix não cadastrado.');
    }

    return configuracao!;
  }

  async buscarPagamentos(salaoId: string): Promise<PagamentosSalaoResultado> {
    const configuracao = await this.repository.buscar(salaoId);
    if (!configuracao) {
      throw new NotFoundException('Configuração do salão não encontrada.');
    }

    return {
      configuracao,
      provedorPagamentoAtivo: this.provedorPagamentoAtivo(),
    };
  }

  async atualizar(input: { salaoId: string; dados: DadosRecebimentoPix }) {
    const dados = this.normalizarDadosPix(input.dados);
    const configuracao = await this.repository.atualizar({
      salaoId: input.salaoId,
      dados,
    });

    if (!configuracao) {
      throw new NotFoundException('Configuração do salão não encontrada.');
    }

    return configuracao;
  }

  async atualizarPagamentos(input: {
    salaoId: string;
    dados: DadosAtualizarPagamentosSalao;
  }): Promise<PagamentosSalaoResultado> {
    const atual = await this.repository.buscar(input.salaoId);
    if (!atual) {
      throw new NotFoundException('Configuração do salão não encontrada.');
    }

    const pixNormalizado = input.dados.pix
      ? this.normalizarDadosPix(input.dados.pix)
      : undefined;

    if (input.dados.receber_pelo_site && !pixNormalizado && !temPixCompleto(atual)) {
      throw new BadRequestException(
        'Cadastre uma chave Pix válida para receber pagamentos pelo site.',
      );
    }

    const configuracao = await this.repository.atualizarPagamentos({
      salaoId: input.salaoId,
      dados: {
        ...input.dados,
        pix: pixNormalizado,
      },
      agora: new Date(),
    });

    if (!configuracao) {
      throw new NotFoundException('Configuração do salão não encontrada.');
    }

    return {
      configuracao,
      provedorPagamentoAtivo: this.provedorPagamentoAtivo(),
    };
  }

  private normalizarDadosPix(dados: DadosRecebimentoPix): DadosRecebimentoPix {
    const chave = normalizarChavePix({
      tipo_chave: dados.tipo_chave,
      chave: dados.chave,
    });
    const erroChave = validarChavePixPorTipo({
      tipo_chave: dados.tipo_chave,
      chave,
    });
    if (erroChave) {
      throw new BadRequestException(erroChave);
    }

    return {
      tipo_chave: dados.tipo_chave,
      chave,
      nome_recebedor: dados.nome_recebedor.trim(),
    };
  }
}
