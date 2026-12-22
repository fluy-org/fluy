import { and, eq, ne } from 'drizzle-orm';
import {
  configuracaoSalao,
  janelaSemanal,
  procedimento,
  profissional,
  salao,
} from '@fluy/schema';
import { Injectable } from '@nestjs/common';
import { InjectDatabase } from '@/database/inject-database.decorator';
import type { Database } from '@/database/database.provider';
import type {
  AtualizarSalaoPersistenciaInput,
  SalaoConsultado,
  SalaoSetupConsultado,
} from '@/modules/salao/contracts';

const CAMPOS_SALAO_CONSULTADO = {
  id: salao.id,
  nome: salao.nome,
  subdominio: salao.subdominio,
  contato_whatsapp: salao.contato_whatsapp,
  endereco: salao.endereco,
  cep: salao.cep,
  logradouro: salao.logradouro,
  numero: salao.numero,
  complemento: salao.complemento,
  bairro: salao.bairro,
  cidade: salao.cidade,
  uf: salao.uf,
  fuso_horario: salao.fuso_horario,
  criado_em: salao.criado_em,
};

@Injectable()
export class SalaoRepository {
  constructor(@InjectDatabase() private readonly database: Database) {}

  async buscarPorId(salaoId: string): Promise<SalaoConsultado | undefined> {
    const saloes = await this.database
      .select(CAMPOS_SALAO_CONSULTADO)
      .from(salao)
      .where(eq(salao.id, salaoId))
      .limit(1);

    return saloes[0];
  }

  async subdominioEmUsoPorOutro({
    subdominio,
    salaoId,
  }: {
    subdominio: string;
    salaoId: string;
  }): Promise<boolean> {
    const saloes = await this.database
      .select({ id: salao.id })
      .from(salao)
      .where(and(eq(salao.subdominio, subdominio), ne(salao.id, salaoId)))
      .limit(1);

    return saloes.length > 0;
  }

  async atualizar({
    salaoId,
    dados,
  }: {
    salaoId: string;
    dados: AtualizarSalaoPersistenciaInput;
  }): Promise<SalaoConsultado | undefined> {
    const saloes = await this.database
      .update(salao)
      .set(dados)
      .where(eq(salao.id, salaoId))
      .returning(CAMPOS_SALAO_CONSULTADO);

    return saloes[0];
  }

  async buscarSetup(
    salaoId: string,
  ): Promise<SalaoSetupConsultado | undefined> {
    const saloes = await this.database
      .select({ subdominio: salao.subdominio })
      .from(salao)
      .where(eq(salao.id, salaoId))
      .limit(1);

    const salaoAtual = saloes[0];
    if (!salaoAtual) {
      return undefined;
    }

    const [procedimentosAtivos, janelas, configuracoes] = await Promise.all([
      this.database
        .select({ id: procedimento.id })
        .from(procedimento)
        .where(
          and(
            eq(procedimento.salao_id, salaoId),
            eq(procedimento.ativo, true),
          ),
        )
        .limit(1),
      this.database
        .select({ id: janelaSemanal.id })
        .from(janelaSemanal)
        .innerJoin(
          profissional,
          eq(janelaSemanal.profissional_id, profissional.id),
        )
        .where(
          and(
            eq(profissional.salao_id, salaoId),
            eq(profissional.ativo, true),
          ),
        )
        .limit(1),
      this.database
        .select({
          receber_pelo_site: configuracaoSalao.receber_pelo_site,
          pagamento_configurado_em: configuracaoSalao.pagamento_configurado_em,
          pix_chave: configuracaoSalao.pix_chave,
          pix_tipo_chave: configuracaoSalao.pix_tipo_chave,
          pix_nome_recebedor: configuracaoSalao.pix_nome_recebedor,
          pix_atualizado_em: configuracaoSalao.pix_atualizado_em,
        })
        .from(configuracaoSalao)
        .where(eq(configuracaoSalao.salao_id, salaoId))
        .limit(1),
    ]);

    const configuracao = configuracoes[0];
    const temPix = Boolean(
      configuracao?.pix_chave &&
        configuracao.pix_tipo_chave &&
        configuracao.pix_nome_recebedor &&
        configuracao.pix_atualizado_em,
    );

    return {
      temProcedimentoAtivo: procedimentosAtivos.length > 0,
      temDisponibilidade: janelas.length > 0,
      temPix,
      pagamentoConfigurado: Boolean(configuracao?.pagamento_configurado_em),
      receberPeloSite: Boolean(configuracao?.receber_pelo_site),
      provedorPagamentoAtivo: true,
      subdominio: salaoAtual.subdominio,
    };
  }
}
