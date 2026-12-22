# Proposta — Configuração de Pagamento pelo Site (por Salão)

**Data:** 2026-12-21
**Status:** Aprovada para implementação (decisões 1A, 2A e 3A fechadas em 2026-12-21)
**Escopo:** Fase 1 (configuração do salão, simplificação do procedimento, catálogo, revisão, checkout, confirmação, WhatsApp e Primeiros passos).
**Contexto do projeto:** Não há dados/usuários em produção ainda — mudanças de schema e remoção de campos legados podem ser feitas diretamente via nova migration Drizzle (`npm run db:generate` → `0018_...`), sem editar migrations já criadas (como `0016_politica_sinal_e_pagamento_salao.sql`, conforme `backend/drizzle/CLAUDE.md`).

---

## 1. Objetivo

Permitir que o **salão** defina de forma simples e explícita:
1. Se quer receber pagamentos pelo site (Pix) ou não.
2. Quando receber pelo site: se cobra **só o sinal**, **o valor total** ou **deixa a cliente escolher** (sinal ou total), e se o pagamento é **obrigatório** ou **opcional** para confirmar o horário.
3. Quando não houver pagamento pelo site (desativado, opcional ou procedimento sem sinal): como prefere receber (**no salão**, **pelo WhatsApp** ou **no salão ou pelo WhatsApp**).

E simplificar o fluxo para os dois lados:
- **Salão:** configuração centralizada em um único lugar, textos em português claro, chave Pix obrigatória apenas se ativar recebimento pelo site, e switch explícito *"Cobrar sinal neste procedimento?"* no cadastro do procedimento.
- **Cliente:** transparência desde o catálogo, resumo financeiro claro na revisão, cards em vez de `<ion-select>` no checkout (quando houver escolha), e botão de WhatsApp com mensagem pronta na tela final (e em "Meus agendamentos") apenas quando faz sentido.

---

## 2. Estado atual do código (fatos verificados)

### O que já existe hoje
- **Fallback sem Pix / provider desligado:** `RecebimentoPixService.verificarPagamentoOnlineDisponivel` (`backend/src/modules/salao-configuracao/recebimento-pix.service.ts:14-26`) retorna `false` quando `PAYMENT_PROVIDER=disabled` ou quando falta qualquer um dos campos `pix_chave`, `pix_tipo_chave`, `pix_nome_recebedor`, `pix_atualizado_em`. Em `AgendamentoService.criar` (`backend/src/modules/agendamento/agendamento.service.ts:396-419`), isso faz o agendamento nascer `agendado` com `pagamento_no_salao = true`.
- **Validação e máscara de chave Pix:** já implementadas em `shared/schema/src/configuracao_salao/configuracao_salao.schema.ts` (`atualizarRecebimentoPixSchema`, `normalizarChavePix`, `validarChavePixPorTipo`) e `frontend/src/app/features/salao/configuracao/configuracao-utils.ts` (`mascararChavePix`, `formatarChavePixParaInput`).
- **Endpoint de setup:** `GET /saloes/eu/setup` (`backend/src/modules/salao/salao-atual.controller.ts:75-92`, `SalaoRepository.buscarSetup` em `backend/src/modules/salao/salao.repository.ts:81-146`, `SalaoSetupConsultado` em `backend/src/modules/salao/contracts/salao.types.ts:21-26`, `toSalaoSetupResponse` em `backend/src/modules/salao/salao.mapper.ts:33-42`, `salaoSetupResponseSchema` em `shared/schema/src/salao/salao.schema.ts:164-171`) hoje devolve `{ tem_procedimento_ativo, tem_disponibilidade, tem_pix, subdominio }`.
- **Modalidades no gateway:** `PagamentoService.iniciar` (`backend/src/modules/pagamento/pagamento.service.ts:224-318`) já aceita `modalidade: 'sinal' | 'total'`, com alocação em `alocarPagamento` (`backend/src/modules/pagamento/pagamento-utils.ts:29-59`).
- **WhatsApp do salão:** `salao.contato_whatsapp` é `NOT NULL` em `shared/schema/src/salao/salao.table.ts:19` e validado em E.164 (`+55...`) por `whatsappInternacionalSchema` (`shared/schema/src/whatsapp/whatsapp.schema.ts:50-63`).
- **Política de sinal atual:** vive por procedimento em `procedimento.politica_sinal` (`'obrigatorio' | 'opcional'`, default `'obrigatorio'`) em `shared/schema/src/procedimento/`.
- **Formulário de procedimento:** `valor_sinal = 0` desabilita sinal apenas por texto auxiliar (*"Use 0 para não cobrar sinal."*). Além disso, `validarSinal` (`shared/schema/src/procedimento/procedimento.schema.ts:130-154`) rejeita `valor_sinal === 0` quando `tipo_sinal === 'percentual'` e `preco > 0`.
- **Checkout:** `frontend/src/app/features/pagina-cliente/pages/checkout/checkout.page.html:286-301` exibe `<ion-select>` com `Sinal` e `Valor total`, sem restrição configurada pelo salão; `checkout.page.ts:189-191,237,348,351` fixa o padrão `'sinal'`.
- **Revisão e submissão da cliente:** `confirmacao-agendamento.component.ts:82-87` (`frontend/src/app/features/pagina-cliente/components/confirmacao-agendamento/confirmacao-agendamento.component.ts`) e `pagina-cliente.page.ts:721-726` (`frontend/src/app/features/pagina-cliente/pages/pagina-cliente/pagina-cliente.page.ts`) sempre pulam o pagamento quando `valor_sinal === 0`.
- **Banner na Agenda:** `frontend/src/app/features/salao/agenda/pages/agenda/agenda.page.html:65-94` exibe alerta amarelo sempre que `!s.tem_pix && !bannerPixDispensado()`, com adiamento de 3 dias em `localStorage` (`fluy:banner-pix-dispensado-ate:${subdominio}` em `agenda.page.ts:188-216`).
- **Primeiros passos:** `primeiros-passos.page.ts:74-83` soma progresso usando `if (s.tem_pix) count++;`; `PrimeirosPassosService` (`frontend/src/app/features/salao/primeiros-passos/services/primeiros-passos.service.ts`) apenas faz `GET /saloes/eu/setup`.

### Problemas / lacunas reais identificados
1. Não existe switch explícito `receber_pelo_site` em `configuracao_salao`; não é possível desligar o recebimento online mantendo a chave Pix salva.
2. Não existe política global do salão para modalidade (`sinal` / `total` / `cliente_escolhe`) nem obrigatoriedade (`obrigatorio` / `opcional`).
3. Não existe preferência de recebimento fora do site (`no_salao` / `whatsapp` / `ambos`).
4. Não há como cobrar **100% pelo site** para procedimentos com `valor_sinal = 0`.
5. `PagamentoService.iniciar` (`backend/src/modules/pagamento/pagamento.service.ts:224-318`) e `PagamentoPublicoService.obterRecebimentoPix` (`backend/src/modules/pagamento/pagamento-publico.service.ts:105-111`) não verificam `receber_pelo_site` nem validam se a `modalidade` enviada pelo cliente é permitida pelo salão.
6. Não existe timestamp de decisão (`pagamento_configurado_em`) para distinguir *"salão nunca configurou"* de *"salão escolheu não receber pelo site"*.
7. `RecebimentoPixService.atualizar` (`backend/src/modules/salao-configuracao/recebimento-pix.service.ts:43-50`) faz trim/lowercase manual apenas para `email` sem chamar `normalizarChavePix` (embora o Zod já normalize na fronteira HTTP via `.overwrite`, chamadas diretas ao service — como em testes unitários — não normalizam CPF/CNPJ/telefone/aleatória).
8. `SalaoPublicoController.buscar` (`backend/src/modules/salao/salao-publico.controller.ts:29-43`) consulta `configuracao_salao` duas vezes (uma via `salaoConfiguracaoService.buscar` e outra dentro de `recebimentoPixService.verificarPagamentoOnlineDisponivel`).
9. `AgendamentoPublicoService.criar` (`backend/src/modules/agendamento/agendamento-publico.service.ts:199-200`) ainda lê o campo legado `dados.pagamento_no_salao === true` além de `dados.opcao_pagamento === 'no_salao'`, e `AgendamentoPublicoService.reservar` (`agendamento-publico.service.ts:229-258`) não valida se o agendamento permite pagamento online (chama `AgendamentoService.criar` com `reservar: true` e sem `exigirSemSinal`).
10. Em `pagina-cliente.page.ts:782-795`, qualquer `409 Conflict` cuja mensagem não contenha `'já possui este procedimento'` ou `'já tem uma reserva'` é exibido como *"Este horário acabou de ser ocupado. Escolha outro horário."* e expulsa a cliente da revisão — mascarando erros de mudança de política de pagamento.
11. Em `checkout.page.ts:253-269` e `checkout.page.html:115-120,197-201`:
    - `modalidadeSelecionada` começa sempre em `'sinal'`, o que mostra `R$ 0,00` (ou valor de sinal indevido) no modo `total` ou quando `valor_sinal === 0`.
    - Os rótulos *"No salão"* e *"diretamente no salão"* estão fixos, mesmo se `forma_pagamento_offline` for `'whatsapp'` ou `'ambos'` (ou se `valorNoSalao() === 0`).
12. Em `meus-agendamentos.component.html` / `.ts`:
    - Linhas 63–66 exibem `Sinal` mesmo quando `valor_sinal === 0` (o mesmo ocorre no painel do salão em `detalhe-agendamento.component.html:85-86`).
    - Linhas 266–271 dizem *"o sinal pago (R$ X) não será devolvido"* usando `valor_pago`, mesmo se a cliente tiver pago o **valor total**.
    - `MeusAgendamentosComponent` (`meus-agendamentos.component.ts:66-79`) não recebe `forma_pagamento_offline` como `input()`, e `obterStatusPagamento` (`meus-agendamentos.component.ts:243-246`) sempre exibe `'Pagamento no salão'` para `concluido` / `pagamento_no_salao`.
13. Em `catalogo-procedimentos.component.html:76-83`, o texto depende apenas de `pagamentoOnlineDisponivel` e `procedimento.politica_sinal`, sem contemplar modo `total` ou WhatsApp.
14. `ProcedimentosPage` (`frontend/src/app/features/salao/procedimentos/pages/procedimentos/procedimentos.page.ts`) não carrega a configuração de pagamento do salão e `FormularioProcedimentoComponent` não possui `input()` para recebê-la.
15. O helper de link `https://wa.me/...` está duplicado em `catalogo-procedimentos.component.ts:52-61`, `meus-agendamentos.component.ts:249-252`, `checkout.page.ts:215-218` e `pagina-cliente.page.ts:108-111`.
16. A tela de confirmação final em `pagina-cliente.page.html:90-134` não possui o botão *"Ver meus agendamentos"* hoje (apenas *"Adicionar ao calendário"* e *"Fechar"*).
17. Os textos de `configuracao.page.html:19,228-230` falam exclusivamente em *"sinal"* / *"Prazo para pagar o sinal (minutos)"*.
18. `configuracao.page.ts` não lê query params para focar/pré-ativar a seção de Pagamentos vindo de Primeiros passos.

---

## 3. Modelo de dados proposto (`@fluy/schema` + Drizzle)

### 3.1. Novos enums em `shared/schema/src/configuracao_salao/configuracao_salao.enums.ts`

```ts
export const MODALIDADE_COBRANCA_ONLINE = [
  'sinal',
  'total',
  'cliente_escolhe',
] as const;
export type ModalidadeCobrancaOnline =
  (typeof MODALIDADE_COBRANCA_ONLINE)[number];

export const FORMA_PAGAMENTO_OFFLINE = [
  'no_salao',
  'whatsapp',
  'ambos',
] as const;
export type FormaPagamentoOffline = (typeof FORMA_PAGAMENTO_OFFLINE)[number];
```

*(Convenção de `CLAUDE.md`: `as const` + type derivado, sem `enum` nativo do TS, PT-BR no domínio, sem dependência de Zod/Drizzle no `.enums.ts`.)*

### 3.2. Novas colunas em `configuracao_salao` (`shared/schema/src/configuracao_salao/configuracao_salao.table.ts`)

| Coluna | Tipo Drizzle | Default | Nullable | Finalidade |
|---|---|---|---|---|
| `receber_pelo_site` | `boolean` | `false` | `false` | Switch principal de recebimento Pix pelo site |
| `modalidade_cobranca_online` | `varchar(20)` | `'sinal'` | `false` | `'sinal' \| 'total' \| 'cliente_escolhe'` |
| `pagamento_online_obrigatorio` | `boolean` | `true` | `false` | `true`: exige pagamento para confirmar; `false`: cliente pode escolher pagar depois |
| `forma_pagamento_offline` | `varchar(20)` | `'no_salao'` | `false` | `'no_salao' \| 'whatsapp' \| 'ambos'` |
| `pagamento_configurado_em` | `timestamp with time zone` | — | `true` | `null` = nunca definiu; preenchido ao escolher "Não receber" nos Primeiros passos ou ao salvar o card Pagamentos |

### 3.3. Remoção de `procedimento.politica_sinal` (impacto verificado)
- **Schema (`@fluy/schema`):** remover `POLITICA_SINAL` / `PoliticaSinal` e coluna/campos `politica_sinal` em `shared/schema/src/procedimento/` (`procedimento.enums.ts`, `procedimento.table.ts`, `procedimento.schema.ts`).
- **Migration Drizzle:** gerar nova migration `0018_...sql` via `npm run db:generate` (drop de `procedimento.politica_sinal` + add das colunas em `configuracao_salao`). Nunca editar `0016_politica_sinal_e_pagamento_salao.sql`.
- **Backend:** atualizar `procedimento.repository.ts:51`, `procedimento.mapper.ts:27,51`, `procedimento/contracts/procedimento.types.ts:32`, `agendamento/contracts/agendamento.types.ts:63,79`, `agendamento.service.ts:407`, e os specs (`agendamento.service.spec.ts`, `procedimento.mapper.spec.ts`, `procedimento.schema.spec.ts`, `procedimento.service.spec.ts`, `procedimento.validator.spec.ts`).
- **Frontend:** atualizar `formulario-procedimento.component.ts/.html`, `catalogo-procedimentos.component.html`, `confirmacao-agendamento.component.ts/.html`.
- **Documentação correlata (conforme `CLAUDE.md`):** atualizar após implementação `docs/features/pagamentos.md`, `docs/flows/PENDENCIAS.md`, `docs/flows/cliente/03-criacao-agendamento.md`, `docs/process/efi-open-finance-integracao.md`, `docs/prompts/execucao-fluxo-pagamento-tdd.md`, `docs/quadro/tarefas/FLY-002-agendamento-sem-pagamento-online.md` e `docs/quadro/tarefas/FLY-006-primeiros-passos-do-salao.md`.
- Procedimento continua definindo apenas `tipo_sinal` e `valor_sinal` (sem sinal = `tipo_sinal: 'fixo', valor_sinal: 0`).
- **Coluna `agendamento.pagamento_no_salao`:** permanece como `boolean` significando *"agendamento sem pagamento online antecipado"*. Em `agendamento.schema.ts:84-85`, manter `opcao_pagamento` (`'online' | 'no_salao'` como valor de transporte para offline) e opcionalmente remover o campo legado `pagamento_no_salao` do DTO de request público (`criarAgendamentoPublicoSchema`) já que não há dados em produção.

### 3.4. Contratos HTTP

1. **Configuração de pagamento do salão (salão autenticado) — substituir `/salao/configuracao/recebimento-pix` por `GET/PUT /salao/configuracao/pagamentos`:**
   - Como não há clientes em produção, **substituir** `GET/PUT /salao/configuracao/recebimento-pix` por um único endpoint atômico `GET/PUT /salao/configuracao/pagamentos` evita dois endpoints gravando colunas sobrepostas em `configuracao_salao` (e evita estados inconsistentes como salvar `receber_pelo_site` sem Pix ou atualizar Pix sem gravar `pagamento_configurado_em`).
   - **Nota de convenção (`CLAUDE.md`):** por carregar 4 campos de Pix (`tipo_chave`, `chave`, `nome_recebedor`, `atualizado_em`), o response agrupa em objeto aninhado `pix` (`null` se incompleto/inexistente).
   - **Request (`PUT`, payload completo — sem update parcial):**
     ```ts
     {
       receber_pelo_site: boolean,
       modalidade_cobranca_online: ModalidadeCobrancaOnline,
       pagamento_online_obrigatorio: boolean,
       forma_pagamento_offline: FormaPagamentoOffline,
       pix?: {
         tipo_chave: TipoChavePix,
         chave: string,
         nome_recebedor: string,
       } | null,
     }
     ```
     - Se `pix` for enviado (objeto não nulo), sempre validar e normalizar com `normalizarChavePix` + `validarChavePixPorTipo` (e reutilizar `normalizarChavePix` também no service, corrigindo a lacuna #7).
     - Se `receber_pelo_site === true`: exigir `pix` válido no payload **ou** já salvo completo no banco (`pix_tipo_chave`, `pix_chave`, `pix_nome_recebedor`, `pix_atualizado_em`); senão responder `400 Bad Request`.
     - Se `receber_pelo_site === false`: **não apagar** as colunas Pix existentes quando `pix` for omitido/`null` (e, se `pix` for enviado junto e válido, atualizar sem ativar `receber_pelo_site`).
     - Sempre preencher `pagamento_configurado_em = new Date()` ao salvar.
     - Comportamento quando `PAYMENT_PROVIDER === 'disabled'`: ver decisão pendente #1 na seção 7.
     - `PUT /salao/configuracao` (`SalaoConfiguracaoController`) continua separado e não aceita as novas colunas de pagamento.
   - **Response (`GET` e `PUT`):**
     ```ts
     {
       receber_pelo_site: boolean,
       modalidade_cobranca_online: ModalidadeCobrancaOnline,
       pagamento_online_obrigatorio: boolean,
       forma_pagamento_offline: FormaPagamentoOffline,
       pagamento_configurado_em: string | null, // ISO datetime
       provedor_pagamento_ativo: boolean, // PAYMENT_PROVIDER !== 'disabled'
       pix: {
         tipo_chave: TipoChavePix,
         chave: string,
         nome_recebedor: string,
         atualizado_em: string, // ISO datetime
       } | null,
     }
     ```
     *(Obs.: `GET /salao/configuracao/pagamentos` retorna `200` mesmo quando `pix === null` — diferente do antigo `GET .../recebimento-pix`, que retornava `404`.)*
   - Os DTOs Nest (`createZodDto`) permanecem em `backend/src/modules/salao-configuracao/contracts/` (conforme `backend/CLAUDE.md`).

2. **Setup do salão (`GET /saloes/eu/setup`):**
   - Expor `pagamento_configurado: boolean` (`Boolean(pagamento_configurado_em)`), `receber_pelo_site: boolean` e `provedor_pagamento_ativo: boolean` além dos campos já existentes (`tem_procedimento_ativo`, `tem_disponibilidade`, `tem_pix`, `subdominio`).

3. **Salão público (`GET /publico/s/:subdominio/salao`):**
   - Estender `salaoPublicoResponseSchema` com:
     - `pagamento_online_disponivel: boolean` → `PAYMENT_PROVIDER !== 'disabled' && configuracao.receber_pelo_site === true && temPixCompleto`.
     - `modalidade_cobranca_online: ModalidadeCobrancaOnline`
     - `pagamento_online_obrigatorio: boolean`
     - `forma_pagamento_offline: FormaPagamentoOffline`
   - **Simplificação:** em `SalaoPublicoController.buscar`, derivar `pagamento_online_disponivel` a partir da `configuracao` já carregada por `salaoConfiguracaoService.buscar` + status do provider, eliminando a segunda query em `configuracao_salao`.

---

## 4. Regras de negócio (backend)

### 4.1. Matriz de pagamento no agendamento público
Dado `procedimento.preco`, `valorSinal = calcularValorSinalDoProcedimento(procedimento)` e a configuração efetiva do salão (`pagamento_online_disponivel`, `modalidade_cobranca_online`, `pagamento_online_obrigatorio`):

| Condição | Exige pagamento online? | Modalidade(s) aceita(s) no checkout | Pode agendar sem pagar (`no_salao`)? |
|---|---|---|---|
| `preco === 0` (gratuito) | Não | Nenhuma | Sim (sempre direto) |
| `!pagamento_online_disponivel` (switch desligado, sem Pix ou provider `disabled`) | Não | Nenhuma | Sim (sempre direto) |
| `modalidade === 'sinal'` e `valorSinal === 0` | Não | Nenhuma | Sim (sempre direto) |
| `modalidade === 'sinal'` e `valorSinal > 0` | Depende de `pagamento_online_obrigatorio` | Somente `'sinal'` | Só se `!pagamento_online_obrigatorio` |
| `modalidade === 'total'` e `preco > 0` | Depende de `pagamento_online_obrigatorio` | Somente `'total'` | Só se `!pagamento_online_obrigatorio` |
| `modalidade === 'cliente_escolhe'` e `valorSinal === 0` e `preco > 0` | Depende de `pagamento_online_obrigatorio` | Somente `'total'` | Só se `!pagamento_online_obrigatorio` |
| `modalidade === 'cliente_escolhe'` e `valorSinal >= preco` e `preco > 0` | Depende de `pagamento_online_obrigatorio` | Somente `'total'` *(evita 2 cards iguais de 100%)* | Só se `!pagamento_online_obrigatorio` |
| `modalidade === 'cliente_escolhe'` e `0 < valorSinal < preco` | Depende de `pagamento_online_obrigatorio` | `'sinal'` ou `'total'` | Só se `!pagamento_online_obrigatorio` |

**Simplificação:** extrair uma função pura para essa matriz no backend (ex.: `avaliarRegraPagamento`) e outra no frontend (ex.: `pagina-cliente-utils.ts`), evitando duplicar as 8 condições entre `AgendamentoService`, `PagamentoService`, catálogo, revisão, página da cliente e checkout.

### 4.2. Aplicação por fluxo (e proteção contra mudanças de configuração)

1. **`POST /publico/s/:subdominio/agendamentos` (`AgendamentoPublicoService.criar` → `AgendamentoService.criar` com `exigirSemSinal: true`):**
   - Substituir a verificação antiga (`valorSinal > 0` e `procedimento.politica_sinal`) pela matriz acima.
   - Se a matriz permite pagamento online **e** `pagamento_online_obrigatorio === true`: recusar com `409 Conflict` e mensagem clara (ex.: `'Este procedimento exige reserva e pagamento online.'`).
   - Se `pagamento_online_obrigatorio === false` e a cliente escolheu `opcao_pagamento: 'no_salao'`: criar `agendado` com `pagamento_no_salao = true`.
   - Se `preco === 0` (gratuito): criar `agendado` com `pagamento_no_salao = false` (para não exibir *"Cobrança: No salão"* em serviço gratuito).
   - Se `preco > 0` e a matriz não permite pagamento online: criar `agendado` com `pagamento_no_salao = true`.

2. **`POST /publico/s/:subdominio/reservas` (`PagamentoPublicoService.reservar` → `AgendamentoPublicoService.reservar` → `AgendamentoService.criar` com `reservar: true`):**
   - Manter `exigirProvedor()` (`503`) e verificação de Pix + `receber_pelo_site === true` (`503` ou `409` se desligado) em `PagamentoPublicoService.reservar`.
   - **Validar a matriz dentro de `AgendamentoService.criar` quando `reservar === true`** (onde `procedimento` e `configuracao` já foram carregados, evitando consultas e dependências duplicadas em `PagamentoPublicoService`): impedir reserva quando `preco === 0` ou `modalidade === 'sinal' && valorSinal === 0` (`409 Conflict`).
   - Ignorar `opcao_pagamento` caso enviado na rota de reserva.

3. **`POST /publico/s/:subdominio/reservas/:id/pagamentos` (`PagamentoPublicoService.iniciar` → `PagamentoService.iniciar`):**
   - **Ordem obrigatória de validação** (para não quebrar retries de tentativas já criadas):
     1. Verificar `reserva` existente, `estado === 'reservado'` e `expira_em > agora` (`404`/`409`).
     2. Se já existir tentativa ativa (`iniciando`/`pendente` via `buscarTentativaAtiva`), prosseguir em `continuarTentativa` mesmo que o salão tenha alterado a configuração depois.
     3. Somente para **nova** cobrança: verificar `receber_pelo_site === true` + Pix completo + `modalidade` permitida pela matriz **usando `valor_sinal` e `preco_total` congelados na reserva** e a configuração atual lida sob lock dentro da transação de `criarOuBuscarTentativa` (seguindo `backend/src/modules/CLAUDE.md:115-120` — não decidir regra sobre leitura anterior ao lock).
     4. Se `receber_pelo_site === false` ou a `modalidade` não for mais permitida pela configuração atual (incluindo o caso em que o salão trocou de `'total'` para `'sinal'` em uma reserva com `valor_sinal === 0`): recusar com `409 Conflict` e mensagem específica (ver decisão pendente #2 na seção 7 sobre snapshot vs validação atual).
   - **Nota sobre `PagamentoPublicoService.obterRecebimentoPix`:**
     - `consultarCheckout` e `listarInstituicoes` também devem exigir `receber_pelo_site === true` além do Pix completo.
     - `GET /reservas/:id/pagamento` (`PagamentoPublicoService.consultar`), **não** deve bloquear por `receber_pelo_site === false` (hoje já chama apenas `exigirProvedor()`), para que cobranças pendentes ou já pagas continuem consultáveis.

4. **Webhook, reconciliação e expiração (`PagamentoWebhookService`, `PagamentoService.processarNotificacao`, `PagamentoExpiracaoService`):**
   - Não consultam `receber_pelo_site` nem `modalidade_cobranca_online`: operam exclusivamente sobre os dados congelados em `cobranca_gateway` e `agendamento`. Desligar o recebimento pelo site ou alterar a modalidade **não** cancela nem impede confirmação de cobranças já criadas, nem impede expiração de reservas vencidas.

---

## 5. UX, UI e Fluxos propostos

### 5.1. Primeiros passos — Passo 3 (`/painel/primeiros-passos`)
- Título: **"Como você quer receber?"**
- Subtítulo: *"Passo 3 · Escolha uma opção"* (concluído quando `pagamento_configurado === true`).
- **Atualização de progresso:** `PrimeirosPassosPage.totalConcluidos()` (`primeiros-passos.page.ts:74-83`) deve passar a contar `s.pagamento_configurado` em vez de `s.tem_pix` (para chegar a `4 de 4 concluídos` no modo offline).
- **Quando `pagamento_configurado === false`:** dois cards clicáveis lado a lado:
  1. **No salão ou WhatsApp** — *"Agendamento direto, sem pagamento pelo site."*
     - Ao clicar: revela 3 pills inline (`No salão`, `WhatsApp`, `No salão ou WhatsApp`). Ao confirmar, chama `PUT /salao/configuracao/pagamentos` (via `ConfiguracaoService`) enviando o payload completo (`receber_pelo_site: false`, `modalidade_cobranca_online: 'sinal'`, `pagamento_online_obrigatorio: true`, `forma_pagamento_offline` escolhida), atualiza o setup local e oculta o banner na Agenda.
  2. **Pix pelo site** — *"Evite faltas cobrando sinal ou valor total ao agendar."*
     - Ao clicar: navega para `/painel/configuracao?secao=pagamentos&ativarPix=true` (focar seção e pré-selecionar *"Receber por Pix no site"*).
- **Quando `pagamento_configurado === true`:** exibir resumo da escolha atual (ex.: *"Pix pelo site"* ou *"No salão / WhatsApp"*) + botão *"Alterar em Configurações"* (evita que clicar em *"No salão ou WhatsApp"* desligue silenciosamente um Pix já ativo).
- Se `provedor_pagamento_ativo === false` (`PAYMENT_PROVIDER=disabled`), exibir nota discreta no card 2 informando que pagamentos online estão indisponíveis no momento.

### 5.2. Banner na Agenda (`/painel/agenda`)
- Só exibir enquanto `!s.pagamento_configurado && !bannerPagamentoDispensado()` (em vez de `!s.tem_pix`).
- Texto: *"Defina como quer receber os pagamentos: pelo site com Pix, no salão ou pelo WhatsApp."* com botão **"Configurar"** para `/painel/primeiros-passos` ou `/painel/configuracao?secao=pagamentos`.
- Renomear a chave de `localStorage` em `agenda.page.ts` de `fluy:banner-pix-dispensado-ate:${subdominio}` para `fluy:banner-pagamento-dispensado-ate:${subdominio}`.

### 5.3. Configurações — Card "Pagamentos" (`/painel/configuracao`)
Um único card com **um único botão "Salvar"** (salvamento atômico de regras + Pix):
- Ler os query params `secao=pagamentos` e `ativarPix=true` ao entrar (para rolagem/pré-seleção vindas de Primeiros passos).
- Se `provedor_pagamento_ativo === false`: aviso no topo (*"Pagamentos online estão indisponíveis no momento. Seus agendamentos seguem funcionando sem cobrança pelo site."*).
- **Seleção principal (2 cards):**
  - `Receber no salão ou WhatsApp` *(padrão para novo salão)*
  - `Receber por Pix no site`
- **Se `Receber no salão ou WhatsApp`:**
  - Pergunta: **"Como suas clientes pagam?"** (3 opções em pills/cards):
    - `No salão, no dia do atendimento`
    - `Pelo WhatsApp, combinando com você`
    - `No salão ou pelo WhatsApp`
- **Se `Receber por Pix no site`:**
  1. **Sua chave Pix** (tipo de chave, chave e nome do recebedor — reutiliza validações/máscaras de `configuracao-utils.ts`).
     - Se `pix !== null` no banco: exibe **resumo colapsado** (*"Pix salvo · CPF •••.456.789-•• · Ana Silva"* + botão **Alterar**). Ao clicar em **Alterar**, exibe botão **Cancelar alteração** para voltar ao resumo salvo; enquanto colapsado, o `PUT` omite `pix` para não bloquear alterações só nas regras.
  2. **O que cobrar pelo site?** (3 mini-cards selecionáveis, padrão: `Só o sinal`):
     - `Só o sinal` — *"Garante o horário agora e o restante fica para depois."*
     - `Valor total` — *"Já recebe tudo ao agendar."*
     - `Cliente escolhe` — *"Mostra duas opções: só o sinal ou valor total."*
  3. **Exigir pagamento para confirmar?** (segmented button, padrão: `Sim, obrigatório`):
     - `Sim, obrigatório`
     - `Não, opcional`
  4. **Quando não for pago pelo site, como recebe?** (3 opções — **só aparece se marcar `Não, opcional`**):
     - `No salão, no dia do atendimento`
     - `Pelo WhatsApp, combinando com você`
     - `No salão ou pelo WhatsApp`
- **Prévia ao vivo** acima do botão **Salvar**: 1 frase clara de como a cliente verá o agendamento com a combinação atual (ex.: *"Sua cliente verá: **Pagar sinal via Pix para confirmar**"*, *"Sua cliente verá: **Combine o pagamento no salão ou pelo WhatsApp**"*). **Quando `provedor_pagamento_ativo === false`**, a prévia deve refletir que o pagamento online está indisponível no momento (caindo para a regra offline).
- **Validação:** ao tentar salvar com `Receber por Pix no site` sem chave Pix válida/salva, bloqueia no front e no back (`400`) com erro claro nos campos do Pix.
- **Texto correlato na mesma página (`configuracao.page.html:228-230`):** ajustar *"Prazo para pagar o sinal (minutos)"* para *"Prazo para pagar a reserva (minutos)"* e o texto auxiliar para cobrir sinal ou valor total.

### 5.4. Formulário de procedimento (`formulario-procedimento`)
- **Dependência de dados:** `ProcedimentosPage` (`procedimentos.page.ts`) carrega a configuração de pagamentos via `ConfiguracaoService` e passa o resumo por `input()` para `FormularioProcedimentoComponent` (mantendo o componente apresentacional sem `HttpClient`, conforme `frontend/CLAUDE.md`).
- Remover campo **"Política do sinal"**.
- Agrupar preço e sinal em um bloco visual **"Valor e sinal"**.
- Exibir nota contextual curta **apenas quando** `provedor_pagamento_ativo && receber_pelo_site && temPixCompleto && modalidade_cobranca_online === 'total'`: *"Seu salão cobra o valor total pelo site hoje. O sinal só entra em vigor se você mudar essa regra em Configurações."*
- **Switch "Cobrar sinal neste procedimento?"** (desabilitado se `preco === 0`; estado inicial = `procedimento.valor_sinal > 0` na edição ou `false` na criação):
  - **Desligado:** esconde os campos de sinal e envia `tipo_sinal: 'fixo'` e `valor_sinal: 0` *(evita erro de validação Zod em `validarSinal`, que hoje rejeita `valor_sinal: 0` quando `tipo_sinal === 'percentual'` e `preco > 0`)*.
  - **Ligado:** mostra segmented button **`Valor fixo` | `Percentual`** + campo de valor (exigindo `> 0`) + linha de apoio ao vivo (*"Sinal de R$ 30,00 · Restante de R$ 70,00"*; quando o sinal for igual ao preço, exibir apenas *"Cobra 100% do valor como sinal"*).

### 5.5. Catálogo público (`catalogo-procedimentos`)
- Receber do pai (`pagina-cliente.page.html`) os campos de `salaoAtual` necessários (`pagamento_online_disponivel`, `modalidade_cobranca_online`, `pagamento_online_obrigatorio`, `forma_pagamento_offline`).
- **Faixa única no topo do catálogo** quando a regra é igual para todos os serviços pagos:
  - `!pagamento_online_disponivel`: *"Agende aqui · Pagamento no salão"* / *"Pagamento pelo WhatsApp"* / *"Pagamento no salão ou pelo WhatsApp"*.
  - `pagamento_online_disponivel && modalidade === 'total'`: *"Pagamento online ao agendar"* (ou *"Pagamento online ou [no salão / pelo WhatsApp]"* se opcional).
- **Quando a regra varia entre procedimentos** (ex.: modo `'sinal'` com alguns serviços com sinal `> 0` e outros com `0`, ou `'cliente_escolhe'` com serviços sem sinal): omitir a faixa global ou usar texto neutro (*"Confira a forma de pagamento em cada serviço"*) e exibir tag por card:
  - `preco === 0`: `Gratuito`.
  - `pagamento_online_disponivel` e `modalidade` é `'sinal'` ou `'cliente_escolhe'` e `valor_sinal > 0`: `Sinal R$ X`.
  - `pagamento_online_disponivel` e `modalidade === 'cliente_escolhe'` e `valor_sinal === 0` e `preco > 0`: `Pagamento online`.
  - `pagamento_online_disponivel` e `modalidade === 'sinal'` e `valor_sinal === 0` e `preco > 0`: tag offline (`No salão` / `WhatsApp` / `No salão ou WhatsApp`).

### 5.6. Revisão antes de confirmar (`confirmacao-agendamento` + `pagina-cliente.page.ts`)
- Usar o mesmo helper da matriz da seção 4.1 em `confirmacao-agendamento.component.ts` e `pagina-cliente.page.ts:721-726` (corrigindo o check atual `procedimento.valor_sinal > 0`).
- **Mini-recibo visual:**
  - *Valor do procedimento:* `R$ X`
  - *Para confirmar agora:*
    - `sinal`: `R$ valor_sinal`
    - `total` (ou `cliente_escolhe` com `valor_sinal === 0` ou `valor_sinal >= preco`): `R$ preco`
    - `cliente_escolhe` com `0 < valor_sinal < preco`: *"A partir de R$ valor_sinal (sinal ou total)"*
    - não vai pagar online / gratuito: `R$ 0,00 · No atendimento` / `Combinar no WhatsApp` / `No salão ou WhatsApp` / `Gratuito`
  - *Restante depois:* `R$ Z` (só exibe se pagamento online fixo em sinal e `0 < Z < preco`).
- **Se pagamento online é opcional** (e aplicável ao procedimento pela matriz):
  - 2 cards: **`Pagar agora com Pix`** (pré-selecionado) vs opção offline conforme `forma_pagamento_offline` (`Pagar no salão`, `Combinar pelo WhatsApp` ou `Pagar no salão ou pelo WhatsApp`).
- **Aviso de prazo + CPF/app do banco:** só aparece quando a cliente **vai** para o pagamento online.
- **Botão final dinâmico:**
  - Vai pagar só sinal → `Reservar e pagar sinal (R$ X)`
  - Vai escolher no checkout (`cliente_escolhe` com `0 < valor_sinal < preco`) → `Ir para pagamento (a partir de R$ X)`
  - Vai pagar total → `Reservar e pagar R$ X`
  - Não vai pagar online → `Confirmar agendamento`
- **Tratamento de `409 Conflict` em `pagina-cliente.page.ts:782-795`:** só tratar como *"horário ocupado"* quando a mensagem realmente indicar indisponibilidade de horário; para erros de política de pagamento (ex.: salão mudou de opcional para obrigatório ou desligou pagamento online), exibir a mensagem da API e recarregar os dados públicos do salão para atualizar a tela de revisão.

### 5.7. Checkout (`checkout.page.ts` / `checkout.page.html`)
- **Inicialização de `modalidadeSelecionada`:** remover o default fixo `'sinal'` (`checkout.page.ts:189-191,237,348,351`). Derivar de `contexto.tentativa` (se retomando) ou da matriz: `'total'` quando `modalidade_cobranca_online === 'total'`, `valor_sinal === 0` ou `valor_sinal >= preco_total`; caso contrário `'sinal'`.
- **Quando `modalidade === 'cliente_escolhe'` e `0 < valor_sinal < preco_total`:**
  - Substituir `<ion-select>` por **2 cards selecionáveis**:
    - **Pagar só o sinal · R$ X** *(selo "Mais escolhido", pré-selecionado)* — *"Garante seu horário agora. O restante de R$ Y você paga depois."*
    - **Pagar tudo agora · R$ Z** — *"Já deixa tudo quitado e não se preocupa no dia."*
  - Respeitar política/prazo visível junto dos cards.
- **Quando a modalidade é fixa (`sinal`, `total`, ou `cliente_escolhe` degenerado com `valor_sinal === 0` ou `>= preco_total`):**
  - Não exibe cards nem `<ion-select>`. Mostra apenas o destaque do valor a pagar (`R$ X · Sinal` ou `R$ Z · Valor total`).
- **Indicador de saldo restante (`checkout.page.html:115-120`) e confirmação (`checkout.page.html:197-201`):**
  - Ocultar quando `valorNoSalao() === 0`.
  - Trocar o rótulo fixo *"No salão"* / *"diretamente no salão"* por texto compatível com `forma_pagamento_offline` (`no_salao` / `whatsapp` / `ambos`).
- **Timer da reserva:** pill discreta; só entra em estilo de alerta quando faltar `< 3 min`.
- **Botão final dinâmico:** `Pagar R$ X no meu banco` (observando que `X` antes de `iniciar()` é `valor_salao`; eventual tarifa `taxa_cliente` e `total_cliente` canônico continuam exibidos após `iniciar()`, antes da autorização no banco).
- **Recuperação se `POST /reservas/:id/pagamentos` retornar `409` por mudança de regra do salão:** exibir a mensagem devolvida pela API com CTA claro para *"Escolher novo horário"* / *"Voltar ao salão"*.

### 5.8. Tela final (confirmação sem pagamento online) e "Meus agendamentos"
- **Helper único de WhatsApp:** extrair `gerarUrlWhatsapp` em `frontend/src/app/shared/utils/salao-utils.ts` e reutilizar em `catalogo-procedimentos`, `confirmacao-agendamento`/`pagina-cliente`, `checkout` e `meus-agendamentos`.
- Na tela final de confirmação (`pagina-cliente.page.html:90-134`), quando o procedimento **não** é gratuito (`preco > 0`), **não** foi pago online e `forma_pagamento_offline` inclui WhatsApp (`'whatsapp'` ou `'ambos'`):
  - Botão primário (`fill="solid"`): **"Combinar pagamento no WhatsApp"** (`target="_blank" rel="noopener noreferrer"`), com link `https://wa.me/{numero}?text=...` contendo mensagem pronta (procedimento, data, hora e valor).
  - Botões secundários (`fill="outline"`): *"Adicionar ao calendário"* e *"Ver meus agendamentos"* (novo botão).
- Quando `forma_pagamento_offline === 'no_salao'` (ou serviço gratuito):
  - Sem botão de WhatsApp de pagamento; apenas aviso simples + *"Adicionar ao calendário"* + *"Ver meus agendamentos"*.
- Em **`meus-agendamentos.component.ts/.html`**:
  - Receber `formaPagamentoOffline` (`FormaPagamentoOffline`) como `input()` vindo de `pagina-cliente.page.html`.
  - Oferecer o mesmo botão **"Combinar pagamento no WhatsApp"** no detalhe enquanto `estado === 'agendado'`, `preco_total > 0`, `valor_pago === 0` e `formaPagamentoOffline` for `'whatsapp'` ou `'ambos'`. *(Nota: reflete a regra atual do salão na Fase 1, pois `agendamento` armazena apenas `pagamento_no_salao: boolean`.)*
  - Atualizar `obterStatusPagamento` (`meus-agendamentos.component.ts:243-246`) para não fixar `'Pagamento no salão'` quando o salão usa `'whatsapp'` ou `'ambos'`.
  - Ocultar linha `Sinal` quando `valor_sinal === 0` (fazer o mesmo em `detalhe-agendamento.component.html:85-86` para consistência).
  - Corrigir texto de cancelamento com `valor_pago > 0` (`meus-agendamentos.component.html:266-271`) para não chamar pagamento integral (inclusive quando `valor_sinal === preco_total`) de *"o sinal pago"* (ver decisão pendente #3 na seção 7).

---

## 6. Fora de escopo (Fase 2)

- Permitir que a cliente pague o **valor restante online** depois que o sinal já foi pago e o agendamento virou `agendado` (hoje `PagamentoService.iniciar` exige `estado === 'reservado'` e dentro de `expira_em`).
- Permitir que a cliente converta uma reserva `reservado` (criada no modo opcional) em `agendado` sem cancelar o horário caso desista de pagar na hora.

---

## 7. Decisões fechadas (2026-12-21)

1. **1A — `PUT /salao/configuracao/pagamentos` com `PAYMENT_PROVIDER=disabled`:** permitir salvar `receber_pelo_site: true` como intenção (mantendo `pagamento_online_disponivel = false` na API pública até ativar o provedor), com aviso claro na UI.
2. **2A — Mudança de configuração entre `POST /reservas` e `POST /reservas/:id/pagamentos` (sem cobrança criada ainda):** validar contra a configuração atual; se incompatível, responder `409` com mensagem clara para a cliente refazer o agendamento (sem coluna extra em `agendamento`).
3. **3A — Texto de cancelamento quando `valor_pago > 0`:**
   - Pagou só o sinal (`valor_sinal > 0` e `valor_pago <= valor_sinal`): *"Ao cancelar, o sinal de R$ X não será devolvido. Deseja continuar?"*
   - Pagou acima do sinal com sinal configurado (`valor_sinal > 0` e `valor_pago > valor_sinal`): *"Ao cancelar, o sinal de R$ S não será devolvido. Para o restante (R$ R), fale com o salão para combinar devolução ou remarcação."* + botão para falar no WhatsApp (com mensagem pronta).
   - Pagou sem sinal configurado (`valor_sinal === 0` e `valor_pago > 0`): *"Ao cancelar, fale com o salão para combinar a devolução ou remarcação do valor pago (R$ X)."* + botão para falar no WhatsApp (com mensagem pronta).
