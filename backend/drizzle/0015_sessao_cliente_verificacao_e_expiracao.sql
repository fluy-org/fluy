-- Convites e autorizacoes ja sao reconciliados pela migration 0012.
ALTER TABLE "sessao_cliente" ADD COLUMN "nome_informado" varchar(200);--> statement-breakpoint
ALTER TABLE "sessao_cliente" ADD COLUMN "verificada_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sessao_cliente" ADD COLUMN "expira_em" timestamp with time zone DEFAULT now() + interval '90 days' NOT NULL;--> statement-breakpoint
ALTER TABLE "sessao_cliente" ADD COLUMN "revogada_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "sessao_cliente_id" uuid;--> statement-breakpoint
ALTER TABLE "agendamento" ADD CONSTRAINT "agendamento_sessao_cliente_id_sessao_cliente_id_fk" FOREIGN KEY ("sessao_cliente_id") REFERENCES "public"."sessao_cliente"("id") ON DELETE set null ON UPDATE no action;
