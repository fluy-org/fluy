import { and, desc, eq, exists, isNull } from 'drizzle-orm';
import { agendamento, aviso, usuarioSalao } from '@fluy/schema';
import { Injectable } from '@nestjs/common';
import { InjectDatabase } from '@/database/inject-database.decorator';
import type { Database } from '@/database/database.provider';
import type {
  AvisoPersistido,
  BuscarAvisoClienteInput,
  BuscarAvisoUsuarioSalaoInput,
  CriarAvisoClienteInput,
  CriarAvisoSalaoInput,
  CriarAvisoUsuarioSalaoInput,
  EscopoAvisoCliente,
  EscopoAvisoUsuarioSalao,
  ListarAvisosClientePersistenciaInput,
  ListarAvisosUsuarioSalaoPersistenciaInput,
} from '@/modules/aviso/contracts';

@Injectable()
export class AvisoRepository {
  constructor(@InjectDatabase() private readonly database: Database) {}

  listarCliente(
    input: ListarAvisosClientePersistenciaInput,
  ): Promise<AvisoPersistido[]> {
    return this.database
      .select()
      .from(aviso)
      .where(
        and(this.filtrarEscopoCliente(input), isNull(aviso.reconhecido_em)),
      )
      .orderBy(desc(aviso.criado_em), desc(aviso.id))
      .limit(input.limite)
      .offset(input.offset);
  }

  listarUsuarioSalao(
    input: ListarAvisosUsuarioSalaoPersistenciaInput,
  ): Promise<AvisoPersistido[]> {
    return this.database
      .select()
      .from(aviso)
      .where(
        and(
          eq(aviso.salao_id, input.salaoId),
          eq(aviso.usuario_salao_id, input.usuarioSalaoId),
          isNull(aviso.reconhecido_em),
        ),
      )
      .orderBy(desc(aviso.criado_em), desc(aviso.id))
      .limit(input.limite)
      .offset(input.offset);
  }

  buscarCliente(
    input: BuscarAvisoClienteInput,
  ): Promise<AvisoPersistido | undefined> {
    return this.buscarPorEscopo(
      and(eq(aviso.id, input.id), this.filtrarEscopoCliente(input)),
    );
  }

  buscarUsuarioSalao(
    input: BuscarAvisoUsuarioSalaoInput,
  ): Promise<AvisoPersistido | undefined> {
    return this.buscarPorEscopo(
      and(
        eq(aviso.id, input.id),
        eq(aviso.salao_id, input.salaoId),
        eq(aviso.usuario_salao_id, input.usuarioSalaoId),
      ),
    );
  }

  reconhecerCliente(
    input: BuscarAvisoClienteInput,
  ): Promise<AvisoPersistido | undefined> {
    return this.reconhecer(
      and(
        eq(aviso.id, input.id),
        this.filtrarEscopoCliente(input),
        isNull(aviso.reconhecido_em),
      ),
    );
  }

  reconhecerUsuarioSalao({
    id,
    salaoId,
    usuarioSalaoId,
  }: BuscarAvisoUsuarioSalaoInput): Promise<AvisoPersistido | undefined> {
    return this.reconhecer(
      and(
        eq(aviso.id, id),
        eq(aviso.salao_id, salaoId),
        eq(aviso.usuario_salao_id, usuarioSalaoId),
        isNull(aviso.reconhecido_em),
      ),
    );
  }

  async reconhecerTodosUsuarioSalao({
    salaoId,
    usuarioSalaoId,
  }: EscopoAvisoUsuarioSalao): Promise<number> {
    const resultados = await this.database
      .update(aviso)
      .set({ reconhecido_em: new Date() })
      .where(
        and(
          eq(aviso.salao_id, salaoId),
          eq(aviso.usuario_salao_id, usuarioSalaoId),
          isNull(aviso.reconhecido_em),
        ),
      )
      .returning({ id: aviso.id });

    return resultados.length;
  }

  async criarParaCliente(
    input: CriarAvisoClienteInput,
  ): Promise<AvisoPersistido> {
    const avisos = await this.database
      .insert(aviso)
      .values({
        salao_id: input.salaoId,
        cliente_id: input.clienteId,
        agendamento_id: input.agendamentoId,
        lembrete_id: input.lembreteId,
        tipo: input.tipo,
        titulo: input.titulo,
        mensagem: input.mensagem,
      })
      .returning();

    return avisos[0];
  }

  async criarParaUsuarioSalao(
    input: CriarAvisoUsuarioSalaoInput,
  ): Promise<AvisoPersistido> {
    const avisos = await this.database
      .insert(aviso)
      .values({
        salao_id: input.salaoId,
        usuario_salao_id: input.usuarioSalaoId,
        agendamento_id: input.agendamentoId,
        lembrete_id: input.lembreteId,
        tipo: input.tipo,
        titulo: input.titulo,
        mensagem: input.mensagem,
      })
      .returning();

    return avisos[0];
  }

  async criarParaSalao(
    input: CriarAvisoSalaoInput,
  ): Promise<AvisoPersistido[]> {
    const usuarios = await this.database
      .select({ id: usuarioSalao.id })
      .from(usuarioSalao)
      .where(eq(usuarioSalao.salao_id, input.salaoId));

    if (usuarios.length === 0) {
      return [];
    }

    return this.database
      .insert(aviso)
      .values(
        usuarios.map(({ id }) => ({
          salao_id: input.salaoId,
          usuario_salao_id: id,
          agendamento_id: input.agendamentoId,
          lembrete_id: input.lembreteId,
          tipo: input.tipo,
          titulo: input.titulo,
          mensagem: input.mensagem,
        })),
      )
      .onConflictDoNothing()
      .returning();
  }

  async possuiUsuarioSalao({
    salaoId,
    usuarioSalaoId,
  }: EscopoAvisoUsuarioSalao): Promise<boolean> {
    const resultados = await this.database
      .select({ id: usuarioSalao.id })
      .from(usuarioSalao)
      .where(
        and(
          eq(usuarioSalao.id, usuarioSalaoId),
          eq(usuarioSalao.salao_id, salaoId),
        ),
      )
      .limit(1);

    return resultados.length > 0;
  }

  private filtrarEscopoCliente({
    salaoId,
    clienteId,
    sessaoClienteId,
  }: EscopoAvisoCliente) {
    return and(
      eq(aviso.salao_id, salaoId),
      eq(aviso.cliente_id, clienteId),
      sessaoClienteId
        ? exists(
            this.database
              .select({ id: agendamento.id })
              .from(agendamento)
              .where(
                and(
                  eq(agendamento.id, aviso.agendamento_id),
                  eq(agendamento.salao_id, salaoId),
                  eq(agendamento.sessao_cliente_id, sessaoClienteId),
                ),
              ),
          )
        : undefined,
    );
  }

  private async buscarPorEscopo(
    filtro: ReturnType<typeof and>,
  ): Promise<AvisoPersistido | undefined> {
    const resultados = await this.database
      .select()
      .from(aviso)
      .where(filtro)
      .limit(1);

    return resultados[0];
  }

  private async reconhecer(
    filtro: ReturnType<typeof and>,
  ): Promise<AvisoPersistido | undefined> {
    const resultados = await this.database
      .update(aviso)
      .set({ reconhecido_em: new Date() })
      .where(filtro)
      .returning();

    return resultados[0];
  }
}
