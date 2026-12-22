import type {
  FormaPagamentoOffline,
  ModalidadeCobrancaOnline,
  TipoChavePix,
} from './configuracao_salao.enums.js';
import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { salao } from '@schema/salao/salao.table.js';

export const configuracaoSalao = pgTable('configuracao_salao', {
  id: uuid('id').primaryKey().defaultRandom(),
  salao_id: uuid('salao_id')
    .notNull()
    .unique()
    .references(() => salao.id, { onDelete: 'cascade' }),
  granularidade_min: integer('granularidade_min').notNull().default(30),
  prazo_reserva_min: integer('prazo_reserva_min').notNull().default(15),
  tolerancia_atraso_min: integer('tolerancia_atraso_min').notNull().default(15),
  antecedencia_min_horas: integer('antecedencia_min_horas').notNull().default(2),
  antecedencia_max_dias: integer('antecedencia_max_dias').notNull().default(60),
  mensagem_confirmacao: text('mensagem_confirmacao'),
  politica_atraso: text('politica_atraso'),
  receber_pelo_site: boolean('receber_pelo_site').notNull().default(false),
  modalidade_cobranca_online: varchar('modalidade_cobranca_online', {
    length: 20,
  })
    .notNull()
    .default('sinal')
    .$type<ModalidadeCobrancaOnline>(),
  pagamento_online_obrigatorio: boolean('pagamento_online_obrigatorio')
    .notNull()
    .default(true),
  forma_pagamento_offline: varchar('forma_pagamento_offline', { length: 20 })
    .notNull()
    .default('no_salao')
    .$type<FormaPagamentoOffline>(),
  pagamento_configurado_em: timestamp('pagamento_configurado_em', {
    withTimezone: true,
  }),
  pix_tipo_chave: varchar('pix_tipo_chave', { length: 20 }).$type<TipoChavePix>(),
  pix_chave: varchar('pix_chave', { length: 200 }),
  pix_nome_recebedor: varchar('pix_nome_recebedor', { length: 200 }),
  pix_atualizado_em: timestamp('pix_atualizado_em', { withTimezone: true }),
});

export const configuracaoSalaoRelations = relations(configuracaoSalao, ({ one }) => ({
  salao: one(salao, {
    fields: [configuracaoSalao.salao_id],
    references: [salao.id],
  }),
}));
