import { and, asc, eq, exists, gt, lte, notExists, or, sql } from 'drizzle-orm';
import {
  agendamento,
  ANTECEDENCIA_PROXIMO_ATENDIMENTO_MIN,
  aparelhoNotificacao,
  cliente,
  cobrancaGateway,
  envioProximoAtendimento,
  eventoAgendamento,
  preferenciaNotificacao,
  PREFERENCIAS_NOTIFICACAO_PADRAO,
  procedimento,
  salao,
  usuarioSalao,
} from '@fluy/schema';
import { Injectable } from '@nestjs/common';
import type { Database } from '@/database/database.provider';
import { InjectDatabase } from '@/database/inject-database.decorator';
import type {
  EnvioProximoAtendimentoReservado,
  ReservarEnviosInput,
} from '@/modules/proximo-atendimento/contracts';

const MAIOR_ANTECEDENCIA_MIN = Math.max(
  ...ANTECEDENCIA_PROXIMO_ATENDIMENTO_MIN,
);

// Varre todos os salões de propósito: o `salao_id` de cada linha amarra todos
// os joins e segue até o envio.
@Injectable()
export class ProximoAtendimentoRepository {
  constructor(@InjectDatabase() private readonly database: Database) {}

  // Escolher e reservar na mesma instrução evita avisar um atendimento
  // cancelado ou remarcado entre uma leitura e uma escrita. Só volta o que esta
  // chamada inseriu, então dois servidores nunca enviam o mesmo aviso.
  async reservarEnvios(
    input: ReservarEnviosInput,
  ): Promise<EnvioProximoAtendimentoReservado[]> {
    const reservado = this.database.$with('reservado').as(
      this.database
        .insert(envioProximoAtendimento)
        .select(this.selecionarPendentes(input))
        .onConflictDoNothing()
        .returning({
          salao_id: envioProximoAtendimento.salao_id,
          usuario_salao_id: envioProximoAtendimento.usuario_salao_id,
          agendamento_id: envioProximoAtendimento.agendamento_id,
          inicio_em: envioProximoAtendimento.inicio_em,
        }),
    );

    return this.database
      .with(reservado)
      .select({
        salaoId: reservado.salao_id,
        usuarioSalaoId: reservado.usuario_salao_id,
        agendamentoId: reservado.agendamento_id,
        inicioEm: reservado.inicio_em,
        fusoHorario: salao.fuso_horario,
        cliente: { nome: cliente.nome },
        procedimento: { nome: procedimento.nome },
      })
      .from(reservado)
      .innerJoin(salao, eq(salao.id, reservado.salao_id))
      .innerJoin(
        agendamento,
        and(
          eq(agendamento.id, reservado.agendamento_id),
          eq(agendamento.salao_id, reservado.salao_id),
        ),
      )
      .innerJoin(
        cliente,
        and(
          eq(cliente.id, agendamento.cliente_id),
          eq(cliente.salao_id, reservado.salao_id),
        ),
      )
      .innerJoin(
        procedimento,
        and(
          eq(procedimento.id, agendamento.procedimento_id),
          eq(procedimento.salao_id, reservado.salao_id),
        ),
      )
      .orderBy(asc(reservado.inicio_em), asc(reservado.agendamento_id));
  }

  private selecionarPendentes({ agora, limite }: ReservarEnviosInput) {
    const antecedencia = sql`make_interval(mins => coalesce(${preferenciaNotificacao.antecedencia_min}, ${PREFERENCIAS_NOTIFICACAO_PADRAO.antecedencia_min}))`;
    const momentoDoAviso = sql`${agendamento.inicio_em} - ${antecedencia}`;

    return (
      this.database
        .select({
          id: sql<string>`gen_random_uuid()`.as('id'),
          salao_id: agendamento.salao_id,
          usuario_salao_id: sql<string>`${usuarioSalao.id}`.as(
            'usuario_salao_id',
          ),
          agendamento_id: sql<string>`${agendamento.id}`.as('agendamento_id'),
          inicio_em: agendamento.inicio_em,
          criado_em: sql<Date>`now()`.as('criado_em'),
        })
        .from(agendamento)
        .innerJoin(
          usuarioSalao,
          eq(usuarioSalao.salao_id, agendamento.salao_id),
        )
        .leftJoin(
          preferenciaNotificacao,
          and(
            eq(preferenciaNotificacao.usuario_salao_id, usuarioSalao.id),
            eq(preferenciaNotificacao.salao_id, agendamento.salao_id),
          ),
        )
        .where(
          and(
            eq(agendamento.estado, 'agendado'),
            gt(agendamento.inicio_em, agora),
            // Redundante com a antecedência de cada pessoa, mas é o que permite
            // usar o índice por horário.
            lte(
              agendamento.inicio_em,
              new Date(agora.getTime() + MAIOR_ANTECEDENCIA_MIN * 60_000),
            ),
            sql`${momentoDoAviso} <= ${agora.toISOString()}::timestamptz`,
            sql`coalesce(${preferenciaNotificacao.proximo_atendimento}, ${PREFERENCIAS_NOTIFICACAO_PADRAO.proximo_atendimento})`,
            this.possuiAparelho(),
            or(
              this.foiRemarcado(),
              and(
                sql`${agendamento.criado_em} <= ${momentoDoAviso}`,
                notExists(
                  this.database
                    .select({ id: cobrancaGateway.id })
                    .from(cobrancaGateway)
                    .where(
                      and(
                        eq(cobrancaGateway.agendamento_id, agendamento.id),
                        eq(cobrancaGateway.salao_id, agendamento.salao_id),
                        sql`${cobrancaGateway.confirmada_em} > ${momentoDoAviso}`,
                      ),
                    ),
                ),
              ),
            ),
            this.aindaNaoAvisado(),
          ),
        )
        // Ordem estável: dois servidores inserindo as mesmas chaves em ordens
        // diferentes travariam um ao outro.
        .orderBy(
          asc(agendamento.inicio_em),
          asc(agendamento.id),
          asc(usuarioSalao.id),
        )
        .limit(limite)
    );
  }

  private possuiAparelho() {
    return exists(
      this.database
        .select({ id: aparelhoNotificacao.id })
        .from(aparelhoNotificacao)
        .where(
          and(
            eq(aparelhoNotificacao.usuario_salao_id, usuarioSalao.id),
            eq(aparelhoNotificacao.salao_id, agendamento.salao_id),
          ),
        ),
    );
  }

  // Quem remarca para daqui a pouco precisa do aviso do horário novo, mesmo que
  // a antecedência já tenha passado.
  private foiRemarcado() {
    return exists(
      this.database
        .select({ id: eventoAgendamento.id })
        .from(eventoAgendamento)
        .where(
          and(
            eq(eventoAgendamento.agendamento_id, agendamento.id),
            eq(eventoAgendamento.tipo, 'remarcado'),
          ),
        ),
    );
  }

  // Sem isto, o que já foi avisado ocuparia o lote e esconderia os demais.
  private aindaNaoAvisado() {
    return notExists(
      this.database
        .select({ id: envioProximoAtendimento.id })
        .from(envioProximoAtendimento)
        .where(
          and(
            eq(envioProximoAtendimento.agendamento_id, agendamento.id),
            eq(envioProximoAtendimento.usuario_salao_id, usuarioSalao.id),
            eq(envioProximoAtendimento.inicio_em, agendamento.inicio_em),
            eq(envioProximoAtendimento.salao_id, agendamento.salao_id),
          ),
        ),
    );
  }
}
