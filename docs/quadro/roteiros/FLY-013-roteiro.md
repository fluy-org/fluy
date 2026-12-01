# Roteiro de Teste do Navegador: FLY-013

**Tarefa:** FLY-013 — Exceções e bloqueios de agenda: interface para folgas, feriados e horários especiais  
**Objetivo:** Validar visualmente a seção **"Dias especiais"** em `/painel/disponibilidade` (cadastro de dia fechado, cadastro de horário diferente, edição, paginação "Ver mais", remoção com confirmação, aviso de agendamentos ativos no dia e ausência de termos técnicos como "override" ou "YYYY-MM-DD"), além do reflexo imediato na página pública de agendamento (`/s/teste`).

---

## 1. Dados & Contas de Teste (Banco Local)

- **Salão Principal:**
  - Usuário Proprietário autenticado no painel local.
  - Subdomínio de exemplo: `teste` (URL pública: `http://localhost:4200/s/teste`).
  - Se houver agendamentos ativos (`agendado` ou `reservado` não expirado) em alguma data futura na agenda do salão (`/painel/agenda`), anote uma dessas datas para testar o aviso de conflito no Cenário D.
- **URLs Alvo:**
  - Painel: `http://localhost:4200/painel/disponibilidade`
  - Página pública: `http://localhost:4200/s/teste`

---

## 2. Cenário A: Cadastrar Dia Especial "Fechado o dia todo" e Reflexo na Página Pública

### URL Alvo
`http://localhost:4200/painel/disponibilidade`

### Passo a Passo Visual
1. Acesse `http://localhost:4200/painel/disponibilidade` autenticado como proprietário do salão.
2. Role até a seção **"Dias especiais"** (subtítulo: *"Folgas, feriados e horários diferentes."*).
3. Clique no botão **"Adicionar dia especial"**.
4. No modal aberto:
   - Selecione uma data futura no calendário (ex: um dia útil em que o salão normalmente abre).
   - Mantenha selecionada a opção **"Fechado o dia todo"**.
   - Clique em **Salvar**.
5. Verifique o retorno no painel:
   - O modal fecha e aparece o toast de sucesso (`"Dia especial salvo com sucesso."`).
   - O dia cadastrado aparece na lista em ordem de data (ex: `"Sex, 25/12 · Fechado"`).
6. Acesse `http://localhost:4200/s/teste`, escolha um procedimento e selecione a data marcada como fechada:
   - Verifique que não há horários disponíveis para agendamento nessa data.

### Checklist Visual (Cenário A)
- [ ] Seção **"Dias especiais"** substitui o cartão antigo e exibe o botão **"Adicionar dia especial"**.
- [ ] Modal abre com calendário (`ion-datetime`), opção **"Fechado o dia todo"** e **"Horário diferente"**.
- [ ] Ao salvar como fechado, o item aparece na lista no formato `DiaSemana, DD/MM · Fechado`.
- [ ] Página pública (`/s/teste`) deixa de oferecer horários nessa data.

---

## 3. Cenário B: Cadastrar e Editar "Horário diferente"

### Passo a Passo Visual
1. Em `http://localhost:4200/painel/disponibilidade`, clique em **"Adicionar dia especial"**.
2. Selecione outra data futura no calendário e escolha **"Horário diferente"**.
3. Teste a validação de período inválido:
   - Preencha `Das` `14:00` e `Às` `10:00` e clique em **Salvar**.
   - Verifique que a mensagem de erro exibida não contém `"override"` nem `"YYYY-MM-DD"`.
4. Ajuste para `09:00` às `13:00` e clique em **Adicionar período** (ou salve direto com `09:00`–`13:00`).
5. Clique em **Salvar**:
   - Verifique que o item aparece na lista como `DiaSemana, DD/MM · 09:00–13:00`.
6. Acesse `http://localhost:4200/s/teste`, escolha um procedimento e selecione essa data:
   - Confirme que apenas horários dentro de `09:00–13:00` são oferecidos.
7. Volte para `http://localhost:4200/painel/disponibilidade`, clique em **Editar** no item criado, altere o horário final para `12:00` e clique em **Salvar**:
   - Confirme que o resumo na lista atualizou para `09:00–12:00`.

### Checklist Visual (Cenário B)
- [ ] Mensagens de validação não usam `"override"` nem `"YYYY-MM-DD"`.
- [ ] Ao salvar `"Horário diferente"`, a lista exibe os períodos configurados (ex: `09:00–13:00`).
- [ ] Página pública oferece somente os horários do período especial.
- [ ] Ação **Editar** abre o modal preenchido (sem permitir trocar a data do registro) e atualiza a lista ao salvar.

---

## 4. Cenário C: Paginação ("Ver mais") e Remoção com Confirmação

### Passo a Passo Visual
1. Na seção **"Dias especiais"**, clique em **"Ver mais"** no rodapé da lista.
   - Verifique que a próxima janela de 31 dias é carregada sem erros (e se houver dias especiais nesse próximo mês, eles passam a aparecer em ordem de data).
2. Clique em **"Voltar ao horário normal"** em um dos dias especiais listados.
3. Observe o alerta de confirmação:
   - Deve perguntar se deseja remover o dia especial e voltar ao horário semanal, com botões **Cancelar** e **Remover**.
4. Clique em **Cancelar** e confirme que o item permanece na lista.
5. Clique novamente em **"Voltar ao horário normal"** e confirme em **Remover**:
   - O item é removido da lista e aparece o toast `"Dia especial removido."`.

### Checklist Visual (Cenário C)
- [ ] Botão **"Ver mais"** carrega a janela seguinte de até 31 dias.
- [ ] **"Voltar ao horário normal"** pede confirmação antes de remover.
- [ ] Cancelar mantém o dia especial; confirmar remove da lista e exibe feedback de sucesso.

---

## 5. Cenário D: Aviso ao Fechar Dia com Agendamentos Ativos

### Passo a Passo Visual
1. Identifique em `http://localhost:4200/painel/agenda` uma data futura que possua pelo menos 1 agendamento ativo (ou crie um agendamento rápido para teste).
2. Em `http://localhost:4200/painel/disponibilidade`, clique em **"Adicionar dia especial"**.
3. Selecione essa data com agendamento ativo, marque **"Fechado o dia todo"** e clique em **Salvar**.
4. Observe o alerta exibido após salvar:
   - Deve exibir: *"Você tem N agendamento(s) neste dia. Ele(s) não será(ão) cancelado(s) automaticamente."*
5. Clique em **Entendi** e verifique em `http://localhost:4200/painel/agenda` que o agendamento continua ativo (não foi cancelado).

### Checklist Visual (Cenário D)
- [ ] Fechar um dia com agendamentos ativos exibe alerta informando a quantidade de agendamentos e que não serão cancelados automaticamente.
- [ ] Agendamentos existentes permanecem intactos na agenda.
