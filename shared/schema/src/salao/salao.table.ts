import { relations } from 'drizzle-orm';
import { pgTable, uuid, varchar, text, timestamp } from 'drizzle-orm/pg-core';
import { usuarioSalao } from '@schema/usuario_salao/usuario_salao.table.js';
import { profissional } from '@schema/profissional/profissional.table.js';
import { configuracaoSalao } from '@schema/configuracao_salao/configuracao_salao.table.js';
import { procedimento } from '@schema/procedimento/procedimento.table.js';
import { cliente } from '@schema/cliente/cliente.table.js';
import { agendamento } from '@schema/agendamento/agendamento.table.js';
import { arquivo } from '@schema/arquivo/arquivo.table.js';
import { LIMITE_SUBDOMINIO } from './salao.constants.js';
import type { FusoHorarioBrasil } from './salao.enums.js';

export const salao = pgTable('salao', {
  id: uuid('id').primaryKey().defaultRandom(),
  nome: varchar('nome', { length: 200 }).notNull(),
  subdominio: varchar('subdominio', { length: LIMITE_SUBDOMINIO })
    .notNull()
    .unique(),
  contato_whatsapp: varchar('contato_whatsapp', { length: 30 }).notNull(),
  endereco: text('endereco').notNull(),
  cep: varchar('cep', { length: 8 }),
  logradouro: varchar('logradouro', { length: 200 }),
  numero: varchar('numero', { length: 20 }),
  complemento: varchar('complemento', { length: 100 }),
  bairro: varchar('bairro', { length: 100 }),
  cidade: varchar('cidade', { length: 100 }),
  uf: varchar('uf', { length: 2 }),
  fuso_horario: varchar('fuso_horario', { length: 60 })
    .notNull()
    .$type<FusoHorarioBrasil>(),
  criado_em: timestamp('criado_em', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const salaoRelations = relations(salao, ({ many, one }) => ({
  usuarios: many(usuarioSalao),
  profissionais: many(profissional),
  configuracao: one(configuracaoSalao),
  procedimentos: many(procedimento),
  clientes: many(cliente),
  agendamentos: many(agendamento),
  arquivos: many(arquivo),
}));
