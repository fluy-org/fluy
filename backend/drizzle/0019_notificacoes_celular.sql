CREATE TABLE "aparelho_notificacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salao_id" uuid NOT NULL,
	"usuario_salao_id" uuid NOT NULL,
	"endereco" text NOT NULL,
	"chave_p256dh" varchar(100) NOT NULL,
	"chave_auth" varchar(40) NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "aparelho_notificacao_endereco_unique" UNIQUE("endereco")
);
--> statement-breakpoint
CREATE TABLE "preferencia_notificacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salao_id" uuid NOT NULL,
	"usuario_salao_id" uuid NOT NULL,
	"novos_agendamentos" boolean DEFAULT true NOT NULL,
	"cancelamentos" boolean DEFAULT true NOT NULL,
	"proximo_atendimento" boolean DEFAULT true NOT NULL,
	"antecedencia_min" integer DEFAULT 30 NOT NULL,
	"lembretes_do_dia" boolean DEFAULT true NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "preferencia_notificacao_usuario_salao_id_unique" UNIQUE("usuario_salao_id")
);
--> statement-breakpoint
CREATE TABLE "envio_proximo_atendimento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salao_id" uuid NOT NULL,
	"usuario_salao_id" uuid NOT NULL,
	"agendamento_id" uuid NOT NULL,
	"inicio_em" timestamp with time zone NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "aparelho_notificacao" ADD CONSTRAINT "aparelho_notificacao_salao_id_salao_id_fk" FOREIGN KEY ("salao_id") REFERENCES "public"."salao"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aparelho_notificacao" ADD CONSTRAINT "aparelho_notificacao_usuario_salao_id_usuario_salao_id_fk" FOREIGN KEY ("usuario_salao_id") REFERENCES "public"."usuario_salao"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferencia_notificacao" ADD CONSTRAINT "preferencia_notificacao_salao_id_salao_id_fk" FOREIGN KEY ("salao_id") REFERENCES "public"."salao"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferencia_notificacao" ADD CONSTRAINT "preferencia_notificacao_usuario_salao_id_usuario_salao_id_fk" FOREIGN KEY ("usuario_salao_id") REFERENCES "public"."usuario_salao"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "envio_proximo_atendimento" ADD CONSTRAINT "envio_proximo_atendimento_salao_id_salao_id_fk" FOREIGN KEY ("salao_id") REFERENCES "public"."salao"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "envio_proximo_atendimento" ADD CONSTRAINT "envio_proximo_atendimento_usuario_salao_id_usuario_salao_id_fk" FOREIGN KEY ("usuario_salao_id") REFERENCES "public"."usuario_salao"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "envio_proximo_atendimento" ADD CONSTRAINT "envio_proximo_atendimento_agendamento_id_agendamento_id_fk" FOREIGN KEY ("agendamento_id") REFERENCES "public"."agendamento"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "aparelho_notificacao_salao_usuario_idx" ON "aparelho_notificacao" USING btree ("salao_id","usuario_salao_id");--> statement-breakpoint
CREATE UNIQUE INDEX "envio_proximo_atendimento_horario_uq" ON "envio_proximo_atendimento" USING btree ("agendamento_id","usuario_salao_id","inicio_em");--> statement-breakpoint
CREATE INDEX "agendamento_salao_inicio_agendado_idx" ON "agendamento" USING btree ("salao_id","inicio_em") WHERE "agendamento"."estado" = 'agendado';