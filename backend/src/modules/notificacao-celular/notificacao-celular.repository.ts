import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import {
  aparelhoNotificacao,
  preferenciaNotificacao,
  usuarioSalao,
} from '@fluy/schema';
import { Injectable } from '@nestjs/common';
import { InjectDatabase } from '@/database/inject-database.decorator';
import type { Database } from '@/database/database.provider';
import type {
  AparelhoNotificacaoInput,
  AparelhoNotificacaoPersistido,
  AtivarAparelhoNotificacaoInput,
  AtualizarPreferenciasNotificacaoInput,
  EscopoNotificacaoCelular,
  PreferenciaNotificacaoPersistida,
} from '@/modules/notificacao-celular/contracts';
import { LIMITE_APARELHOS_POR_USUARIO } from '@/modules/notificacao-celular/notificacao-celular-data';

@Injectable()
export class NotificacaoCelularRepository {
  constructor(@InjectDatabase() private readonly database: Database) {}

  listarAparelhos({
    salaoId,
    usuarioSalaoId,
  }: EscopoNotificacaoCelular): Promise<AparelhoNotificacaoPersistido[]> {
    return this.database
      .select()
      .from(aparelhoNotificacao)
      .where(
        and(
          eq(aparelhoNotificacao.salao_id, salaoId),
          eq(aparelhoNotificacao.usuario_salao_id, usuarioSalaoId),
        ),
      );
  }

  async possuiAparelho(input: AparelhoNotificacaoInput): Promise<boolean> {
    const resultados = await this.database
      .select({ id: aparelhoNotificacao.id })
      .from(aparelhoNotificacao)
      .where(this.filtrarAparelho(input))
      .limit(1);

    return resultados.length > 0;
  }

  async buscarAparelho(
    input: AparelhoNotificacaoInput,
  ): Promise<AparelhoNotificacaoPersistido | undefined> {
    const resultados = await this.database
      .select()
      .from(aparelhoNotificacao)
      .where(this.filtrarAparelho(input))
      .limit(1);

    return resultados[0];
  }

  // O conflito atravessa salões de propósito: o aparelho que troca de conta
  // deixa de pertencer à anterior no mesmo comando. Acima do teto, saem os
  // ativados há mais tempo.
  async substituirAparelho({
    salaoId,
    usuarioSalaoId,
    endereco,
    chaves,
  }: AtivarAparelhoNotificacaoInput): Promise<void> {
    const dados = {
      salao_id: salaoId,
      usuario_salao_id: usuarioSalaoId,
      chave_p256dh: chaves.p256dh,
      chave_auth: chaves.auth,
      atualizado_em: new Date(),
    };

    const daConta = and(
      eq(aparelhoNotificacao.salao_id, salaoId),
      eq(aparelhoNotificacao.usuario_salao_id, usuarioSalaoId),
      ne(aparelhoNotificacao.endereco, endereco),
    );

    await this.database.transaction(async (tx) => {
      // Sem o bloqueio, duas ativações simultâneas não veem o aparelho uma da
      // outra e passam do teto.
      await tx
        .select({ id: usuarioSalao.id })
        .from(usuarioSalao)
        .where(
          and(
            eq(usuarioSalao.id, usuarioSalaoId),
            eq(usuarioSalao.salao_id, salaoId),
          ),
        )
        .for('no key update');

      await tx
        .insert(aparelhoNotificacao)
        .values({ ...dados, endereco })
        .onConflictDoUpdate({
          target: aparelhoNotificacao.endereco,
          set: dados,
        });

      await tx.delete(aparelhoNotificacao).where(
        and(
          daConta,
          inArray(
            aparelhoNotificacao.id,
            tx
              .select({ id: aparelhoNotificacao.id })
              .from(aparelhoNotificacao)
              .where(daConta)
              .orderBy(
                desc(aparelhoNotificacao.atualizado_em),
                desc(aparelhoNotificacao.id),
              )
              .offset(LIMITE_APARELHOS_POR_USUARIO - 1),
          ),
        ),
      );
    });
  }

  async removerAparelho(input: AparelhoNotificacaoInput): Promise<void> {
    await this.database
      .delete(aparelhoNotificacao)
      .where(this.filtrarAparelho(input));
  }

  // Entre a leitura e a resposta do serviço de push, o aparelho pode ter
  // trocado de conta ou renovado as chaves: esse registro novo não está morto.
  async removerAparelhoMorto(
    aparelho: AparelhoNotificacaoPersistido,
  ): Promise<void> {
    await this.database
      .delete(aparelhoNotificacao)
      .where(
        and(
          eq(aparelhoNotificacao.id, aparelho.id),
          eq(aparelhoNotificacao.salao_id, aparelho.salao_id),
          eq(aparelhoNotificacao.usuario_salao_id, aparelho.usuario_salao_id),
          eq(aparelhoNotificacao.chave_p256dh, aparelho.chave_p256dh),
          eq(aparelhoNotificacao.chave_auth, aparelho.chave_auth),
        ),
      );
  }

  async buscarPreferencias({
    salaoId,
    usuarioSalaoId,
  }: EscopoNotificacaoCelular): Promise<
    PreferenciaNotificacaoPersistida | undefined
  > {
    const resultados = await this.database
      .select()
      .from(preferenciaNotificacao)
      .where(
        and(
          eq(preferenciaNotificacao.salao_id, salaoId),
          eq(preferenciaNotificacao.usuario_salao_id, usuarioSalaoId),
        ),
      )
      .limit(1);

    return resultados[0];
  }

  // Grava só os campos recebidos: duas opções trocadas ao mesmo tempo não
  // desfazem uma à outra.
  async atualizarPreferencias({
    salaoId,
    usuarioSalaoId,
    dados,
  }: AtualizarPreferenciasNotificacaoInput): Promise<
    PreferenciaNotificacaoPersistida | undefined
  > {
    const resultados = await this.database
      .insert(preferenciaNotificacao)
      .values({
        ...dados,
        salao_id: salaoId,
        usuario_salao_id: usuarioSalaoId,
      })
      .onConflictDoUpdate({
        target: preferenciaNotificacao.usuario_salao_id,
        set: { ...dados, atualizado_em: new Date() },
        setWhere: eq(preferenciaNotificacao.salao_id, salaoId),
      })
      .returning();

    return resultados[0];
  }

  private filtrarAparelho({
    salaoId,
    usuarioSalaoId,
    endereco,
  }: AparelhoNotificacaoInput) {
    return and(
      eq(aparelhoNotificacao.endereco, endereco),
      eq(aparelhoNotificacao.salao_id, salaoId),
      eq(aparelhoNotificacao.usuario_salao_id, usuarioSalaoId),
    );
  }
}
