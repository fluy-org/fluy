import { relations } from 'drizzle-orm';
import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { salao } from '@schema/salao/salao.table.js';
import { usuarioSalao } from '@schema/usuario_salao/usuario_salao.table.js';

export const aparelhoNotificacao = pgTable(
  'aparelho_notificacao',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    salao_id: uuid('salao_id')
      .notNull()
      .references(() => salao.id, { onDelete: 'cascade' }),
    usuario_salao_id: uuid('usuario_salao_id')
      .notNull()
      .references(() => usuarioSalao.id, { onDelete: 'cascade' }),
    // Único no sistema inteiro: o aparelho que troca de conta passa a pertencer
    // só à conta atual.
    endereco: text('endereco').notNull().unique(),
    chave_p256dh: varchar('chave_p256dh', { length: 100 }).notNull(),
    chave_auth: varchar('chave_auth', { length: 40 }).notNull(),
    criado_em: timestamp('criado_em', { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizado_em: timestamp('atualizado_em', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('aparelho_notificacao_salao_usuario_idx').on(
      t.salao_id,
      t.usuario_salao_id,
    ),
  ],
);

export const aparelhoNotificacaoRelations = relations(
  aparelhoNotificacao,
  ({ one }) => ({
    salao: one(salao, {
      fields: [aparelhoNotificacao.salao_id],
      references: [salao.id],
    }),
    usuarioSalao: one(usuarioSalao, {
      fields: [aparelhoNotificacao.usuario_salao_id],
      references: [usuarioSalao.id],
    }),
  }),
);
