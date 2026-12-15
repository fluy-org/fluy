# Pagamentos

## Exibição da confirmação

O vencimento do cronômetro do checkout não substitui uma confirmação recebida do backend. Cobrança confirmada com divergência mantém a orientação de contato com o salão, sem garantir o horário. No retorno bancário, a interface só afirma que o agendamento está confirmado quando a cobrança está confirmada, sem divergência, e a reserva está `agendado`. Sem esses dados, orienta consultar o salão antes de pagar novamente.

## Confirmação concorrente com nova ocupação

A confirmação adquire o mesmo bloqueio transacional de salão/data civil usado na criação e remarcação, antes de bloquear a reserva e a cobrança. Dentro da transação, verifica novamente a sobreposição com outros agendamentos da profissional. Se o horário já foi ocupado, registra a cobrança confirmada com divergência, sem promover a reserva nem alocar o pagamento ao atendimento. O tratamento segue o fluxo de confirmação tardia, sem devolução automática.

## Atualização do checkout — 28/10/2026

O HTTP de checkout expõe o nome do recebedor congelado na cobrança para que mudança no cadastro não altere a identificação exibida em tentativa pendente. Valor, tarifa e total continuam canônicos no backend. Sem mudança de DDL. Confirmação tardia preserva divergência e orienta contato com o salão para remarcação/devolução; não há devolução automática nesta entrega. Sinal zero/procedimento gratuito não cria cobrança online.


Modela todo movimento financeiro do domínio. Separa **infra de pagamento** (webhook e cobrança do gateway — reutilizáveis por qualquer feature que envolva dinheiro externo) de **domínio-específico** (a "cola" entre um agendamento e as cobranças que o cobrem). Reembolsos também têm entidade própria porque podem existir de forma independente das cobranças.

---

## `webhook_gateway_evento`

### Responsabilidade

Registra cada evento recebido do gateway de pagamento — confirmação de cobrança, reembolso confirmado, falha, etc. Serve como fonte única de verdade para eventos externos, com dedupe garantido por `id_externo` (hash da origem e do evento) e status de processamento próprio (recebido → processando → processado / ignorado / falhou / morto).

### Atributos principais

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | UUID | Sim | Identificador único. |
| `id_externo` | string | Sim | Hash da origem e do ID do evento (**único**). Garante dedupe em retries. |
| `tipo_bruto` | string | Sim | Tipo informado pelo gateway (ex.: `charge.confirmed`). |
| `tipo_normalizado` | tipo_evento_gateway | Sim | Tipo normalizado pelo sistema. |
| `payload` | json | Sim | Notificação normalizada autenticada, com origem; não contém corpo bruto nem credenciais. |
| `status` | status_webhook_gateway | Sim | Estado do processamento do evento pelo Fluy. |
| `erro_mensagem` | string | Não | Preenchido em falhas. |
| `recebido_em` | timestamp | Sim | Data do recebimento. |
| `processado_em` | timestamp | Não | Data da conclusão do processamento. |
| `atualizado_em` | timestamp | Sim | Última atualização do registro. |

### Relacionamentos

- Referencia `cobranca_gateway` indiretamente via `id_externo` (não é FK direta — pode chegar evento antes da cobrança estar registrada localmente).

### Features relacionadas

- [Pagamentos](../features/pagamentos.md)

### Observações

- **Um provider ativo por configuração.** A origem fica em `payload.provider`; o inbox autenticado é reprocessado independentemente da configuração ativa.
- **Dedupe** é garantido pelo `UNIQUE(id_externo)`.

---

## `cobranca_gateway`

### Responsabilidade

Representa **uma cobrança criada no gateway de pagamento** — o objeto que corresponde a "o gateway sabe que há X reais a serem pagos por essa referência". Existe independente de qualquer agendamento; é a vinculação com o agendamento que se dá via `pagamento_agendamento`.

### Atributos principais

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | UUID | Sim | Identificador único interno. |
| `id_externo` | string | Não | ID da cobrança no gateway; pode estar ausente na iniciação e é único por `provedor`. |
| `idempotency_key` | string | Sim | Chave gerada pelo Fluy antes de criar a cobrança (**única**); permite retry seguro em caso de timeout na criação. |
| `valor` | decimal | Sim | Valor da cobrança. |
| `metodo` | metodo_pagamento_gateway | Sim | Método usado na cobrança (depende do gateway escolhido). |
| `status` | status_cobranca_gateway | Sim | Estado atual da cobrança. |
| `criada_em` | timestamp | Sim | Data de criação no gateway. |
| `confirmada_em` | timestamp | Não | Preenchido quando `status = confirmada`. |
| `atualizado_em` | timestamp | Sim | Última atualização. |

### Relacionamentos

- Pode ser referenciada por N `pagamento_agendamento` (na prática, 1:1 no fluxo atual).
- Pode receber N `reembolso`.

### Features relacionadas

- [Pagamentos](../features/pagamentos.md)

### Observações

- **Origem:** `cobranca_gateway.provedor` identifica obrigatoriamente a integração. Toda correlação externa exige a origem; unicidade por `(provedor, id_externo)` conforme migração 0013.
- **Snapshots:** recebedor, pagador e cotação são congelados antes da chamada externa para manter retries consistentes.
- **`idempotency_key`** é padrão de mercado para retentativas seguras — evita cobrança duplicada quando o Fluy chama o gateway e não recebe resposta.
- **Reembolso** aparece em entidade própria (`reembolso`), não como status intermediário aqui.
- Ver **Decisões em aberto** no [README](./README.md): a implementação atual usa Pix via Open Finance da Efí somente em homologação.

---

## `cobranca_manual`

### Responsabilidade

Registra dinheiro que entrou **fora do gateway** — pagamento presencial (dinheiro, PIX pessoal, cartão de máquina) declarado pelo salão. Cobre tanto sinal antecipado quanto valor restante recebido na conclusão.

### Atributos principais

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | UUID | Sim | Identificador único. |
| `valor` | decimal | Sim | Valor registrado. |
| `metodo` | metodo_pagamento_manual | Sim | Forma pela qual o dinheiro entrou fisicamente. |
| `registrada_por` | UUID | Sim | `usuario_salao` que fez o registro. |
| `registrada_em` | timestamp | Sim | Momento do registro. |

### Relacionamentos

- Pode ser referenciada por N `pagamento_agendamento` (na prática, 1:1 no fluxo atual).
- Pode receber N `reembolso`.

### Features relacionadas

- [Pagamentos](../features/pagamentos.md)

### Observações

- **`cobranca_manual` só existe quando dinheiro realmente entrou.** No MVP, "não recebi o restante" não é registrado — a pendência simplesmente permanece como valor a receber.
- **Na conclusão do atendimento**, a cobrança nasce com `valor` igual ao valor pendente no instante da conclusão (`preco_total` menos a soma das cobranças confirmadas) e `registrada_por` igual ao `usuario_salao` da requisição autenticada. A criação da cobrança, do `pagamento_agendamento` e da transição do agendamento acontece em uma única transação — ver [conclusão de atendimento](../flows/salao/07-conclusao-atendimento.md).

---

## `pagamento_agendamento`

### Responsabilidade

**Vínculo entre um agendamento e a cobrança que o cobre** — de gateway OU manual. Um agendamento pode ter vários. No Pix total, a mesma cobrança tem alocações separadas de sinal e restante; o campo opcional `valor` guarda o valor de cada alocação, sem a taxa do cliente. Vínculos antigos sem alocação usam o valor da cobrança. A data financeira permanece na cobrança referenciada.

### Atributos principais

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | UUID | Sim | Identificador único. |
| `agendamento_id` | UUID | Sim | Agendamento coberto. |
| `cobranca_gateway_id` | UUID | Não | Cobrança de gateway referenciada. |
| `cobranca_manual_id` | UUID | Não | Cobrança manual referenciada. |
| `tipo` | tipo_pagamento_agendamento | Sim | Se a cobrança pagou o sinal ou o restante. A conclusão grava `restante`; o pagamento online do sinal grava `sinal`. |
| `valor` | decimal | Não | Valor alocado do principal, usado para separar sinal e restante de uma cobrança Pix total. |

**Regra:** exatamente um entre `cobranca_gateway_id` e `cobranca_manual_id` é preenchido (XOR).

### Relacionamentos

- Pertence a 1 `agendamento`.
- Referencia 1 `cobranca_gateway` **ou** 1 `cobranca_manual` (XOR).

### Features relacionadas

- [Pagamentos](../features/pagamentos.md)
- [Gestão de Agendamentos](../features/gestao-agendamentos.md)
- [Faturamento](../features/faturamento.md)

### Observações

- **Quitação** de um agendamento é derivada: soma dos valores confirmados alocados (ou da cobrança quando não há alocação) ≥ `agendamento.preco_total`.
- **Escolha de duas FKs (XOR) em vez de FK polimórfica** preserva integridade referencial no Postgres — ver [README — Convenções](./README.md).

---

## `reembolso`

### Responsabilidade

Representa a devolução de um valor a partir de uma cobrança já confirmada — de gateway ou manual. Pode ser parcial, pode existir mais de um por cobrança (embora raro), e sempre tem seu próprio ciclo (criado → confirmado).

### Atributos principais

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | UUID | Sim | Identificador único. |
| `cobranca_gateway_id` | UUID | Não | Cobrança de gateway reembolsada. |
| `cobranca_manual_id` | UUID | Não | Cobrança manual reembolsada. |
| `valor` | decimal | Sim | Valor reembolsado. |
| `motivo` | string | Não | Motivo opcional (registro interno). |
| `id_externo_gateway` | string | Não | ID do estorno no gateway (só quando cobrança de origem é de gateway e o reembolso passou pelo gateway). |
| `criado_em` | timestamp | Sim | Data de criação do registro. |
| `confirmado_em` | timestamp | Não | Data em que o reembolso foi confirmado (via webhook, para gateway; imediato, para manual). |

**Regra:** exatamente um entre `cobranca_gateway_id` e `cobranca_manual_id` é preenchido (XOR — mesmo padrão de `pagamento_agendamento`).

### Relacionamentos

- Referencia 1 `cobranca_gateway` **ou** 1 `cobranca_manual` (XOR).

### Features relacionadas

- [Pagamentos](../features/pagamentos.md)

### Observações

- **Regra atual do MVP:** reembolso só faz sentido quando cliente pagou o **valor total** — a parte do sinal nunca é reembolsada (ver [gestao-agendamentos.md — Cancelamento](../features/gestao-agendamentos.md#cancelamento-pela-cliente)). Nesse caso, `reembolso.valor = pagamento_total − valor_sinal`.
- **Estrutura suporta reembolso parcial arbitrário** caso surja necessidade de negócio (ex.: salão devolve metade em acordo).
- **Reembolso manual** (dinheiro devolvido em mãos) é registrado apontando para `cobranca_manual`; não tem `id_externo_gateway`.

---

## Enums

### `tipo_evento_gateway`

| Valor | Significado |
|---|---|
| `cobranca_confirmada` | Cobrança do gateway foi paga. |
| `reembolso_confirmado` | Reembolso feito pelo gateway foi processado. |
| `falhou` | Tentativa de pagamento falhou (recusa, expiração no gateway, etc.). |

Novos valores são adicionados conforme surgirem eventos relevantes do gateway.

### `status_webhook_gateway`

| Valor | Significado |
|---|---|
| `recebido` | Webhook chegou; ainda não foi processado. |
| `processando` | Processamento em andamento. |
| `processado` | Processado com sucesso. |
| `ignorado` | Ignorado deliberadamente (tipo desconhecido, duplicata detectada, etc.). |
| `falhou` | Processamento falhou; será retentado. |
| `morto` | Falhou o número máximo de tentativas; requer investigação. |

### `metodo_pagamento_gateway`

| Valor | Significado |
|---|---|
| `pix` | Cobrança PIX via gateway. |
| `cartao` | Cobrança de cartão via gateway. |

O fluxo externo atual é Pix via Open Finance; outros métodos enumerados não implicam integração entregue.

### `status_cobranca_gateway`

| Valor | Significado |
|---|---|
| `pendente` | Cobrança criada, aguardando pagamento. |
| `confirmada` | Pagamento confirmado pelo gateway. |
| `expirada` | Prazo de pagamento no gateway expirou. |
| `falhou` | Tentativa de pagamento recusada. |

### `tipo_pagamento_agendamento`

| Valor | Significado |
|---|---|
| `sinal` | Cobrança do sinal, paga antes do atendimento. |
| `restante` | Cobrança do valor restante, registrada na conclusão. |

### `metodo_pagamento_manual`

| Valor | Significado |
|---|---|
| `dinheiro` | Espécie. |
| `pix_pessoal` | PIX direto entre a cliente e o salão (fora do gateway). |
| `cartao_maquina` | Máquina de cartão física do salão. |
| `outro` | Qualquer outro método fora do gateway. |

## Estado implementado da integração externa

O detalhamento atualizado está em [Efí Open Finance](../process/efi-open-finance-integracao.md). O fluxo inclui estado local `iniciando`, tentativa idempotente, inbox normalizado, confirmação transacional e reprocessamento por job. Nem todos os estados operacionais descritos acima estão implementados: não há backoff, limite de tentativas ou envio automático para `morto`.

Reembolsos e tarifas de produção permanecem sujeitos às definições de produto e viabilidade. Cotação zero na homologação não comprova tarifa zero nem recebimento líquido em produção.
