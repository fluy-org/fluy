# Pendências e decisões adiadas

## Atualização de 21/12/2026 (Configuração de pagamento pelo salão — Fase 1)

- **Substitui a decisão de 23/11/2026 sobre `politica_sinal` por procedimento:** a obrigatoriedade e modalidade de pagamento agora vivem em `configuracao_salao` (`receber_pelo_site`, `modalidade_cobranca_online`, `pagamento_online_obrigatorio`, `forma_pagamento_offline`, `pagamento_configurado_em`). O procedimento define apenas se cobra sinal e quanto (`tipo_sinal`, `valor_sinal`).
- **Decisões fechadas:**
  - `PAYMENT_PROVIDER=disabled`: permite salvar `receber_pelo_site = true` como intenção (mantendo `pagamento_online_disponivel = false` na API pública até ativar o provedor).
  - Mudança de configuração entre reserva e início de cobrança: valida contra a configuração atual sob lock; se incompatível, retorna `409 Conflict`.
  - Cancelamento com valor pago: separa o sinal (não devolvido) do restante/total sem sinal (combinar devolução ou remarcação com o salão via WhatsApp).
- **Fase 2 pendente:** permitir pagar o **restante online** após o sinal já ter confirmado o agendamento e permitir converter reserva `reservado` opcional em `agendado` sem cancelar o horário.

## Atualização de 18/12/2026 (revisão final da versão de demonstração)

- **Link mágico ainda não implementado** (decidido nos itens 5 e 7). Efeitos conhecidos na demonstração:
  - A cliente já cadastrada que troca de aparelho, limpa o navegador ou toca em "Sair ou trocar de pessoa" volta a se identificar, mas não recupera o histórico nem os avisos anteriores.
  - Retomar ou pagar uma reserva só funciona no aparelho em que ela foi feita.
- **Credencial da cliente nas consultas públicas:** trafega no cabeçalho `x-cliente-credencial`, para não ficar registrada em URLs. A query continua aceita como alternativa.
- **Sair ou agendar como outra pessoa** remove do aparelho os atalhos "Retomar pagamento" daquele salão, porque a nova identificação não tem acesso à reserva anterior. A reserva segue valendo até o prazo e depois expira sozinha.

## Atualização de 23/11/2026 (FLY-002: Sinal Opcional e Agendamento sem Pagamento Online)

- **Política de sinal por procedimento**: cada procedimento define `politica_sinal` (`obrigatorio` ou `opcional`, padrão `obrigatorio`).
- **Salão sem recebimento online configurado**: quando o salão não possui chave Pix ativa ou o provedor estiver desativado (`pagamento_online_disponivel === false`), procedimentos com sinal não impedem o agendamento; a exigência de sinal online cai para presencial/no salão, criando o agendamento diretamente no estado `agendado` com a flag `pagamento_no_salao = true`.
- **Sinal opcional com pagamento online ativo**: a cliente pode optar entre antecipar o sinal via Pix (gerando reserva pendente) ou pagar presencialmente no salão (criando o agendamento direto como `agendado` e `pagamento_no_salao = true`).
- **Cancelamento e retenção**: avisos sobre retenção de sinal só são apresentados se houver valor efetivamente pago (`valor_pago > 0`).

## Atualização de 28/10/2026

Decisões de gateway e recebimento: Efí autorizada em homologação, recebimento direto na conta atual, tarifa discriminada paga pela cliente. Sinal zero confirma sem antecipação (decisão obtida nesta execução). Confirmação tardia orienta contato do salão. Permanecem pendentes contratação multi-salão/bancos externos, mecanismo e preço da tarifa e reembolsos fora desta entrega. Estas decisões prevalecem sobre as hipóteses históricas abaixo.


Este documento consolida as decisões que foram **explicitamente adiadas** durante o desenho dos fluxos, bem como as principais dúvidas em aberto que aparecem espalhadas pelos MDs de cada fluxo. Serve como checklist antes de partir para modelagem/implementação de cada área.

Última atualização: 2026-09-14

---

## 1. Pagamento — gateway e infraestrutura

**Status:** adiado explicitamente pelo usuário.

- **Qual gateway usar?** Em avaliação: Woovi (só PIX) ou Asaas (PIX + cartão). Nenhum cravado.
- **Titular da conta de recebimento:** salão recebe direto (conecta sua conta no gateway) OU Fluy recebe e repassa via split? Impacto grande em regulação, risco de chargeback, complexidade de onboarding do salão.
- **Métodos aceitos:** dependem do gateway.
- **Política de reembolso** em cancelamento pelo salão: automático via gateway ou manual? Decisão travada pelo gateway não estar escolhido.

**Onde impacta nos fluxos:**
- [cliente/03-criacao-agendamento.md](./cliente/03-criacao-agendamento.md)
- [salao/08-cancelamento.md](./salao/08-cancelamento.md)
- [salao/05-agendamento-manual.md](./salao/05-agendamento-manual.md)

---

## 2. Cobrança do SaaS (monetização do Fluy)

**Status:** adiado. MVP sem cobrança, foco em validar função primeiro.

- Modelo: assinatura mensal, freemium, percentual sobre transações, outro?
- Valor de referência? (concorrente ColavoSalon = R$ 26,99/mês)
- Trial gratuito? Duração?
- Dados fiscais do salão (CNPJ, razão social) — coletar no onboarding ou depois?

**Onde impacta:** [salao/01-onboarding.md](./salao/01-onboarding.md)

---

## 3. LGPD e privacidade

**Status:** não coberto no MVP; precisa entrar cedo.

- **Consentimento** no primeiro acesso da cliente (aviso de política de privacidade). O cadastro já tem aceite e aviso curto, que inclui mensagens do salão sobre agendamentos. Divulgação e promoções não estão cobertas. Falta uma política completa, revisada por advogado, e um aviso para a cliente cadastrada pelo próprio salão.
- **Direito à exclusão** da cliente (LGPD art. 18): fluxo para cliente/salão apagar cadastro.
- **Retenção de dados** de agendamentos após exclusão (necessidade legal x direito da cliente).
- **Exportação (portabilidade)** dos dados da cliente.
- **Log de acessos e auditoria** — o que o salão vê, o que o Fluy processa.

**Onde impacta:**
- [cliente/01-primeiro-acesso.md](./cliente/01-primeiro-acesso.md)
- [salao/11-clientes-historico.md](./salao/11-clientes-historico.md)

---

## 4. Multi-usuário no salão (multi-profissional futuro)

**Status:** modelagem preparada, UI adiada. MVP = 1 usuário por salão.

- Sistema de papéis (dono, funcionário, admin?).
- Permissões por papel (quem pode faturar, quem pode alterar catálogo, etc.).
- Convite/gestão de usuários (adicionar/remover funcionário).
- Logs de auditoria (o que foi feito por quem).
- Agenda por profissional (cada um com sua disponibilidade e agendamentos).
- Filtro por profissional na agenda e no faturamento.
- Comissões (quando faturamento multi-profissional).

**Onde impacta:**
- [salao/03-disponibilidade.md](./salao/03-disponibilidade.md) — disponibilidade por profissional
- [salao/06-agenda-dia.md](./salao/06-agenda-dia.md) — filtro
- [salao/13-faturamento.md](./salao/13-faturamento.md) — coluna por profissional
- Modelagem geral já deve prever

---

## 5. Recuperação de acesso da cliente (perdeu UUID)

**Status:** Decisão tomada (FLY-001).

- **Solução adotada:** Link mágico de uso único gerado pelo salão diretamente no painel administrativo, na ficha da cliente (`/salao/clientes/:id`), e compartilhado via WhatsApp (`wa.me`).
- **Vantagens:** Custo zero, sem dependência de contratação de provedor terceiro de SMS/WhatsApp, e aproveita o contato humano já existente entre o salão e a cliente.
- Ao clicar no link mágico no dispositivo da cliente, a sessão daquele dispositivo é promovida a verificada (`verificada_em = agora`), restaurando o acesso ao histórico completo de agendamentos, fotos e avisos.

**Onde impacta:**
- [cliente/02-retorno.md](./cliente/02-retorno.md)
- [cliente/04-cancelamento.md](./cliente/04-cancelamento.md)
- [salao/11-clientes-historico.md](./salao/11-clientes-historico.md)

---

## 6. Merge de cadastros duplicados

**Status:** adiado; MVP não tem funcionalidade automatizada.

- Cliente que cadastrou WhatsApp digitado errado cria duplicata.
- Salão precisa poder mesclar dois cadastros preservando histórico dos dois.
- Definir regras: qual cadastro sobrevive, o que acontece com UUIDs órfãos, mescla de imagens/notas/agendamentos.

**Onde impacta:** [salao/11-clientes-historico.md](./salao/11-clientes-historico.md)

---

## 7. Validação de identidade da cliente e segurança da sessão

**Status:** Contenção de segurança implementada (FLY-001).

- **Riscos reais identificados (além de agendamentos fantasma):**
  - **Exposição de dados pessoais (LGPD):** informar o WhatsApp de outra cliente em dispositivo novo expunha nome completo cadastrado, histórico completo de procedimentos, datas, valores e fotos de referência (rosto/corpo).
  - **Prejuízo financeiro:** cancelamento indevido de agendamentos com retenção de sinal ou estorno fraudulento.
  - **Abuso de agenda:** agendamentos maliciosos ocupando a grade do salão em nome de clientes reais.
- **Regras implementadas na contenção (FLY-001):**
  - Sessão em novo dispositivo para WhatsApp já existente nasce **não-verificada** (`verificada_em = null`).
  - Nunca expõe o nome cadastrado da cliente (exibe o nome informado na identificação daquele dispositivo).
  - Histórico de agendamentos, imagens de referência e avisos anteriores ficam ocultos para a sessão não-verificada.
  - Agendamentos criados durante uma sessão não-verificada ficam vinculados àquela sessão (`sessao_cliente_id`) e só podem ser visualizados ou cancelados por ela. Os avisos desses agendamentos também aparecem para ela.
  - Sessões possuem expiração deslizante (90 dias) e suporte a revogação explícita (`DELETE /publico/s/:subdominio/cliente/sessao`) via botão "Sair ou trocar de pessoa".
  - Rate limiting dedicado no endpoint de identificação por IP (20/min) e por WhatsApp (3/min) com resposta amigável em português.
  - Credencial do cliente trafega em header `x-cliente-credencial`, saindo da query string.
- **Recuperação de acesso completo:** Realizada via link mágico enviado pelo salão (conforme item 5).

**Onde impacta:**
- [cliente/01-primeiro-acesso.md](./cliente/01-primeiro-acesso.md)
- [cliente/02-retorno.md](./cliente/02-retorno.md)
- [salao/05-agendamento-manual.md](./salao/05-agendamento-manual.md)

---

## Pendências menores (revisitar quando surgir demanda real)

- **Combos / múltiplos procedimentos por agendamento** — decisão MVP: 1 por agendamento; salão cria "Corte+Escova" como procedimento único.
- **Categorias de procedimentos** — adiado; catálogo achatado no MVP.
- **Recorrência de disponibilidade** (ex.: "toda última sexta é folga") — cadastro data a data no MVP.
- **Cliente aceitar/recusar remarcação** — MVP: não; salão decide, cliente é comunicada.
- **Reversão de conclusão / no-show** — MVP: terminal; correção via suporte se necessário.
- **Múltiplos pagamentos parciais no valor restante** — MVP: um método só.
- **Notificar cliente após no-show** ("sentimos sua falta") — depende de canal WhatsApp.
- **Bloqueio de clientes com N no-shows** — fora do MVP.
- **Cancelamento em massa** pelo salão (ex.: fecha 3 dias) — um a um no MVP.
- **Snoozing/adiar lembrete** — editar data no MVP; snooze rápido fora.
- **Recorrência de lembrete** — fora do MVP.
- **Envio automático de mensagem à cliente por lembrete** (ex.: manutenção) — MVP notifica só o salão.
- **Exportação de faturamento (CSV/PDF)** — fora do MVP.
- **Gráficos no faturamento** — fora do MVP; foco em tabelas.
- **Comparativo período anterior no faturamento** — fora do MVP.
- **Reconciliação com extrato bancário/gateway** — fora do MVP.
- **Descontos concedidos** (registro explícito) — fluxo não desenhado.
- **Nota fiscal/recibo digital** — salão emite manualmente hoje; fora do MVP.
- **2FA para login do salão** — fora do MVP.
- **Login por WhatsApp código** — considerar v2.
- **Multi-salão para o mesmo dono** — 1 salão por usuário no MVP.
- **Pausar conta do salão temporariamente** (viagens, licença) — fora do MVP.
- **Domínio próprio do salão** (white-label) — fora do MVP; só subdomínio `nome.fluy.app`.
- **Cliente com múltiplos agendamentos simultâneos** — provavelmente permitir; confirmar.
- **Horário de verão** — assumido inexistente (verdade em 2026); revisitar se voltar.
- **Janela cruzando meia-noite** — bloqueado no MVP; sem suporte a atendimento noturno cruzando dias.

---

## Como usar este documento

- Antes de iniciar a modelagem ou implementação de um bloco, revisar as pendências relacionadas.
- Quando uma decisão for tomada, mover a entrada correspondente para o MD do fluxo afetado (seção "Regras de negócio") e remover daqui.
- Adicionar novas pendências aqui à medida que aparecem em novas discussões.
