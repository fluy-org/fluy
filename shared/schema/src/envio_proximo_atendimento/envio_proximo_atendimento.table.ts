import { relations } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agendamento } from '@schema/agendamento/agendamento.table.js';
import { salao } from '@schema/salao/salao.table.js';
import { usuarioSalao } from '@schema/usuario_salao/usuario_salao.table.js';

export const envioProximoAtendimento = pgTable(
  'envio_proximo_atendimento',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    salao_id: uuid('salao_id')
      .notNull()
      .references(() => salao.id, { onDelete: 'cascade' }),
    usuario_salao_id: uuid('usuario_salao_id')
      .notNull()
      .references(() => usuarioSalao.id, { onDelete: 'cascade' }),
    agendamento_id: uuid('agendamento_id')
      .notNull()
      .references(() => agendamento.id, { onDelete: 'cascade' }),
    // Horário avisado, e não o atual do agendamento: remarcar libera um aviso
    // novo sem repetir o que já saiu.
    inicio_em: timestamp('inicio_em', { withTimezone: true }).notNull(),
    criado_em: timestamp('criado_em', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // É esta chave que impede dois servidores de avisarem o mesmo horário.
    uniqueIndex('envio_proximo_atendimento_horario_uq').on(
      t.agendamento_id,
      t.usuario_salao_id,
      t.inicio_em,
    ),
  ],
);

export const envioProximoAtendimentoRelations = relations(
  envioProximoAtendimento,
  ({ one }) => ({
    salao: one(salao, {
      fields: [envioProximoAtendimento.salao_id],
      references: [salao.id],
    }),
    usuarioSalao: one(usuarioSalao, {
      fields: [envioProximoAtendimento.usuario_salao_id],
      references: [usuarioSalao.id],
    }),
    agendamento: one(agendamento, {
      fields: [envioProximoAtendimento.agendamento_id],
      references: [agendamento.id],
    }),
  }),
);
