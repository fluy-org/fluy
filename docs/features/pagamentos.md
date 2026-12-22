# Pagamentos

## Atualização de 21/12/2026 (Configuração de pagamento pelo site por salão)

- **Política centralizada no salão (`configuracao_salao`):**
  - `receber_pelo_site` (padrão `false`): liga/desliga cobrança Pix pelo site sem apagar a chave Pix cadastrada.
  - `modalidade_cobranca_online`: `'sinal'` (padrão), `'total'` ou `'cliente_escolhe'`.
  - `pagamento_online_obrigatorio` (padrão `true`): define se pagar pelo site é obrigatório para confirmar ou opcional (permitindo pagar fora do site).
  - `forma_pagamento_offline`: `'no_salao'` (padrão), `'whatsapp'` ou `'ambos'` — usado quando o recebimento online está desligado, indisponível, opcional ou não aplicável ao serviço.
  - `pagamento_configurado_em`: registra quando o salão concluiu a escolha (diferenciando "nunca configurou" de "escolheu não receber pelo site").
- **Endpoint único e atômico:** `GET/PUT /salao/configuracao/pagamentos` substitui `GET/PUT /salao/configuracao/recebimento-pix`. Permite salvar a intenção `receber_pelo_site = true` mesmo com `PAYMENT_PROVIDER=disabled` (mantendo `pagamento_online_disponivel = false` na API pública até ativar o provedor).
- **Procedimento simplificado:** `procedimento.politica_sinal` foi removido; o procedimento define apenas se cobra sinal e quanto (`tipo_sinal` + `valor_sinal`), seguindo a regra de obrigatoriedade do salão.
- **Validação de modalidade no início do pagamento:** `PagamentoService.iniciar` mantém retries de tentativas já criadas, mas para novas cobranças valida sob lock a configuração atual e a modalidade permitida (`409 Conflict` se a regra mudou entre a reserva e o pagamento).
- **Cancelamento justo (sem reembolso automático):**
  - Só sinal pago: avisa que o sinal não será devolvido.
  - Pagou acima do sinal com sinal configurado: avisa que o sinal não será devolvido e orienta combinar devolução ou remarcação do restante com o salão (com atalho de WhatsApp).
  - Pagou total sem sinal configurado: orienta combinar devolução ou remarcação do valor pago com o salão (com atalho de WhatsApp).

## Atualização de 24/11/2026 (FLY-005: Confiabilidade do pagamento online)

- **Prazo decidido por `ocorridoEm`:** a validação de pagamento dentro do prazo de reserva usa a data e hora do pagamento informadas pelo provedor bancário (`ocorridoEm`), e não a hora do processamento (`agora`). Pagamentos feitos dentro do prazo mesmo com webhook atrasado são confirmados normalmente (`agendado`).
- **Reconciliação ativa no job de expiração:** antes de cancelar reservas com expiração atingida, o job de expiração consulta o provedor bancário para cobranças pendentes. Se constar pagamento confirmado, a reserva é promovida para `agendado` antes do cancelamento da agenda.
- **Retorno seguro e desacoplado de navegador:** a tela `/retorno-pagamento` recebe o `identificadorPagamento` retornado pela Efí para consultar de forma segura a reserva e redirecionar a cliente para a tela de status do agendamento, funcionando mesmo quando o link foi aberto em navegador diferente (ex: webview do WhatsApp redirecionando para navegador padrão do celular).
- **Avisos ao salão:** o salão recebe avisos dedicados:
  - `agendamento_pago_confirmado`: emitido quando uma reserva com sinal ou valor total online é confirmada.
  - `pagamento_apos_prazo`: emitido quando um pagamento é confirmado após a reserva ter sido expirada/cancelada, instruindo a ação manual (encaixe na agenda ou estorno).

## Atualização de 23/11/2026 (FLY-002: Salão sem Pagamento Online e Sinal Opcional)

- **Salão sem recebimento online (`pagamento_online_disponivel = false`)**: salões sem chave Pix ativa ou com provedor desativado continuam permitindo agendamento de procedimentos com sinal; a cobrança online prévia é suprimida e o agendamento nasce como `agendado` com `pagamento_no_salao = true`. O valor total fica pendente para pagamento presencial.
- **Sinal Opcional (`politica_sinal = 'opcional'`)**: a cliente escolhe entre adiantar o sinal via Pix ou pagar no salão presencialmente.
- **Cancelamento**: o aviso de retenção de sinal só ocorre se houver sinal efetivamente pago (`valor_pago > 0`).

## Atualização de 28/10/2026

Decisões de 28/10/2026: recebimento direto na conta atual do salão por chave Pix, sem abertura de conta bancária ou repasse pelo Fluy. A cliente paga tarifa adicional discriminada antes da autorização. Contratação, valor e mecanismo da tarifa de produção dependem da Efí. Sinal zero confirma sem antecipação, inclusive gratuito; eventual total fica para o atendimento. Confirmação tardia exige contato com o salão para combinar remarcação/devolução, sem garantir horário e sem devolução automática.


## Objetivo

Processar e registrar todo movimento financeiro relacionado a agendamentos: sinal pago pela cliente via gateway online e valor restante ou sinal antecipado pago presencialmente/manualmente, garantindo rastreio para o [[faturamento]].

## Usuários envolvidos

- Cliente final (paga sinal ou total via gateway)
- Salão (registra pagamentos manuais; opera reembolsos)

## Capacidades de produto

O fluxo externo entregue está em [Efí Open Finance](../process/efi-open-finance-integracao.md): Pix em homologação, confirmação e retry. As capacidades de reembolso abaixo não representam integração automática implementada.

### Sinal online (gateway)

- Iniciar transação com gateway a partir do fluxo de criação de agendamento.
- Aceitar pagamento parcial (sinal) ou total conforme escolha da cliente.
- Calcular sinal a partir da configuração do procedimento (percentual ou fixo, congelado no momento do agendamento).
- Confirmar pagamento via webhook (idempotente contra retries) e promover reserva para `Agendado`.
- Permitir múltiplas tentativas de pagamento enquanto a reserva não expirar.
- Suportar tratamento de pagamento recusado, expirado, ou reserva liberada durante checkout.

### Pagamento manual (registro pelo salão)

- Registrar pagamento presencial no ato da conclusão do atendimento com método escolhido (dinheiro, PIX, cartão máquina, outros).
- Registrar sinal já pago em dinheiro / antecipado quando salão cria agendamento manual.
- Registrar "não recebeu valor pendente" (cortesia / perdão) com aviso ao salão.
- Um método por pagamento no MVP — se cliente pagou em 2 métodos, salão escolhe o predominante.

### Reembolso

- Suportar reembolso de sinal em cancelamento pelo salão (política padrão sugerida: reembolsar; salão pode desmarcar).
- Reter sinal em cancelamento pela cliente e em no-show.
- Manter estado consistente quando reembolso falha no gateway ("reembolso pendente" + retry).

### Valor pendente

- Calcular `valor_pendente = valor_total - sinal_pago` e expor no agendamento e na agenda do dia.
- Marcar valor pendente como quitado quando salão registra pagamento do restante ao concluir.

## Documentos de referência

- fluxos/cliente/03-criacao-agendamento.md
- fluxos/salao/05-agendamento-manual.md
- fluxos/salao/07-conclusao-atendimento.md
- fluxos/salao/08-cancelamento.md
- fluxos/salao/10-no-show.md

## Dependências

Depende de:
- [[gestao-procedimentos]] (configuração de sinal por procedimento)
- [[configuracao-do-salao]] (prazo de reserva sem pagamento)
- Integração Pix via Open Finance da Efí, restrita à homologação

Usado por:
- [[gestao-agendamentos]] (bloqueia transição `Reservado` → `Agendado`; registra pagamento na conclusão)
- [[faturamento]] (agrega recebimento por método e sinais retidos)

## Observações

- **Gateway atual:** Efí Open Finance em homologação, selecionado por configuração; sem suporte simultâneo de providers.
- **Recebimento atual:** chave Pix do salão congelada na tentativa. A habilitação multi-salão e o modelo de produção continuam pendentes de validação.
- **Métodos aceitos** para sinal online dependem do gateway.
- **Reembolso automático vs. manual** trava com a escolha do gateway.
- **Comprovante/recibo digital para a cliente** fora do MVP — provável responsabilidade do gateway ou do salão manualmente.
- **Nota fiscal** fora do MVP.
- **Múltiplos pagamentos parciais** do valor restante fora do MVP.
- **Descontos concedidos** (registro explícito) — fluxo não desenhado ainda.
- Webhooks do gateway devem ser sempre idempotentes.
- Ao trocar o provider configurado, cobranças antigas não são encaminhadas ao novo adapter. Eventos autenticados continuam em reprocessamento local; novos callbacks antigos não são aceitos automaticamente.

O catálogo público expõe valor_sinal monetário calculado pelo mesmo helper do
agendamento. A reserva revalida e congela valores; catálogo não autoriza
preço do browser. Iniciar prepara tentativa; a tela exibe principal/tarifa/total
canônicos antes de oferecer o botão externo de autorização.
