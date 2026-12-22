ALTER TABLE "configuracao_salao" ADD COLUMN "receber_pelo_site" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracao_salao" ADD COLUMN "modalidade_cobranca_online" varchar(20) DEFAULT 'sinal' NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracao_salao" ADD COLUMN "pagamento_online_obrigatorio" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracao_salao" ADD COLUMN "forma_pagamento_offline" varchar(20) DEFAULT 'no_salao' NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracao_salao" ADD COLUMN "pagamento_configurado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "procedimento" DROP COLUMN "politica_sinal";