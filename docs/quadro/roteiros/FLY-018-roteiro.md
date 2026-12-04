# Roteiro de Teste Visual — FLY-018 · Faturamento: espaçamento, fuso legível e estado vazio único

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local).
- **Pré-requisito de dados:**
  - Para validar período sem movimento: selecionar um período sem atendimentos concluídos nem sinais retidos (ex.: `Mês anterior` ou intervalo customizado sem registros).
  - Para validar período com movimento: pelo menos 1 atendimento concluído com pagamento em `Pix` ou `Cartão na maquininha` (e opcionalmente 1 falta com sinal retido).

## 2. URLs Alvo

- **Faturamento:** `http://localhost:4200/painel/faturamento`
- **Agenda do salão:** `http://localhost:4200/painel/agenda`
- **Detalhe do agendamento:** `http://localhost:4200/painel/agenda/:id`

## 3. Passo a Passo Visual

### Cenário A — Período sem movimento (estado vazio único)
1. Acesse `http://localhost:4200/painel/faturamento`.
2. Selecione um período sem nenhum atendimento concluído nem sinal retido (ex.: `Semana anterior` ou um intervalo customizado no passado sem movimento).
3. Confirme que:
   - Aparece **apenas um único estado vazio** com ícone e a mensagem **Nenhum atendimento ou pagamento neste período**.
   - Os cards de resumo zerados e as seções de **Recebimentos por método**, **Sinais retidos** e **Atendimentos realizados** ficam escondidos (não há repetição de mensagens vazias).

### Cenário B — Fuso horário legível e alinhamento no celular
1. Ainda em `http://localhost:4200/painel/faturamento` (em viewport desktop e depois em viewport mobile, ex.: `375x812`).
2. Observe a linha de fuso horário abaixo do seletor de período.
3. Confirme que:
   - O fuso aparece em formato legível (ex.: **Horário de Brasília**), sem nenhum identificador técnico como `America/Sao_Paulo` ou sublinhado (`_`).
   - No celular (`< 768px`), a linha do fuso fica centralizada (acompanhando o alinhamento do período curto acima), com ícone e textos alinhados verticalmente e tamanho de fonte uniforme entre `Fuso do salão` e `Horário de Brasília`.

### Cenário C — Mensagens de lista vazia parciais e uniformidade dos cards
1. Selecione um período que tenha **apenas** um atendimento concluído sem pagamento registrado (ou apenas um atendimento concluído sem sinais retidos).
2. Confirme que:
   - Os cards **Recebimentos por método**, **Sinais retidos por cancelamento e faltas** e **Atendimentos realizados** possuem o mesmo estilo visual (borda, raio e sombra).
   - Qualquer mensagem de lista vazia interna (ex.: `Nenhum recebimento neste período.`, `Nenhum sinal retido neste período.` ou `Nenhum atendimento concluído neste período.`) possui espaçamento interno adequado (`padding`) e fica centralizada, sem encostar na borda.

### Cenário D — Vocabulário único e formas de pagamento consistentes
1. Na agenda (`http://localhost:4200/painel/agenda`), abra um agendamento `Agendado` e clique em **Concluir atendimento**.
2. Confirme que as opções de pagamento exibem **Dinheiro**, **Pix**, **Cartão na maquininha** e **Outro**. Conclua o atendimento usando **Pix** ou **Cartão na maquininha**.
3. Verifique no detalhe do agendamento que o desfecho e as ações não exibem "No-show" (exibem **Marcar falta** / **Não compareceu**).
4. Volte para `http://localhost:4200/painel/faturamento` no período atual e confirme que:
   - O resumo exibe **Valor médio por atendimento** (e nunca "Ticket médio").
   - A seção de sinais retidos tem o título **Sinais retidos por cancelamento e faltas** e motivo **Falta** (e nunca "No-show").
   - As formas de pagamento exibem exatamente os mesmos nomes (**Pix**, **Cartão na maquininha**, **Dinheiro**), acompanhadas da origem legível (**Registrado por você** ou **Pago pelo app**).

## 4. Checklist de Validação Visual

- [ ] As mensagens de lista vazia não encostam na borda e ficam centralizadas.
- [ ] Nenhum identificador técnico de fuso (ex.: `America/Sao_Paulo`) aparece na tela.
- [ ] No celular, a linha do fuso fica alinhada, centralizada e com tamanho uniforme.
- [ ] Um período sem movimento mostra um único estado vazio e esconde as seções vazias.
- [ ] Os cards de recebimentos por método e sinais retidos têm o mesmo estilo visual.
- [ ] As formas de pagamento têm o mesmo nome na conclusão e no faturamento (`Pix`, `Cartão na maquininha`, `Dinheiro`), com origem legível (`Registrado por você` / `Pago pelo app`).
- [ ] "Ticket médio" e "No-show" não aparecem mais.
