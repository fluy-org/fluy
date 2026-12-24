import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { salao } from '@schema/salao/salao.table.js';
import { usuarioSalao } from '@schema/usuario_salao/usuario_salao.table.js';
import { PREFERENCIAS_NOTIFICACAO_PADRAO } from './preferencia_notificacao.constants.js';
import type { AntecedenciaProximoAtendimentoMin } from './preferencia_notificacao.enums.js';

export const preferenciaNotificacao = pgTable('preferencia_notificacao', {
  id: uuid('id').primaryKey().defaultRandom(),
  salao_id: uuid('salao_id')
    .notNull()
    .references(() => salao.id, { onDelete: 'cascade' }),
  usuario_salao_id: uuid('usuario_salao_id')
    .notNull()
    .unique()
    .references(() => usuarioSalao.id, { onDelete: 'cascade' }),
  novos_agendamentos: boolean('novos_agendamentos')
    .notNull()
    .default(PREFERENCIAS_NOTIFICACAO_PADRAO.novos_agendamentos),
  cancelamentos: boolean('cancelamentos')
    .notNull()
    .default(PREFERENCIAS_NOTIFICACAO_PADRAO.cancelamentos),
  proximo_atendimento: boolean('proximo_atendimento')
    .notNull()
    .default(PREFERENCIAS_NOTIFICACAO_PADRAO.proximo_atendimento),
  antecedencia_min: integer('antecedencia_min')
    .notNull()
    .default(PREFERENCIAS_NOTIFICACAO_PADRAO.antecedencia_min)
    .$type<AntecedenciaProximoAtendimentoMin>(),
  lembretes_do_dia: boolean('lembretes_do_dia')
    .notNull()
    .default(PREFERENCIAS_NOTIFICACAO_PADRAO.lembretes_do_dia),
  atualizado_em: timestamp('atualizado_em', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const preferenciaNotificacaoRelations = relations(
  preferenciaNotificacao,
  ({ one }) => ({
    salao: one(salao, {
      fields: [preferenciaNotificacao.salao_id],
      references: [salao.id],
    }),
    usuarioSalao: one(usuarioSalao, {
      fields: [preferenciaNotificacao.usuario_salao_id],
      references: [usuarioSalao.id],
    }),
  }),
);
