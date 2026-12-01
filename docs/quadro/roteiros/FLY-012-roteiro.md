# Roteiro de Teste do Navegador: FLY-012

**Tarefa:** FLY-012 — Disponibilidade: tela semanal clara, cópia de horários que funciona e salvar visível  
**Objetivo:** Validar visualmente a tela de disponibilidade semanal (`/painel/disponibilidade`), garantindo clareza para donos de salão, ocultação do select de profissional quando há apenas 1 ativo, cópia de horários ("Copiar para…"), adição de períodos sem sobreposição automática, mensagens de erro com o nome do dia, barra fixa de salvar com indicador de alterações pendentes, confirmação ao sair sem salvar e navegação inferior do painel.

---

## 1. Dados & Contas de Teste (Banco Local)

- **Salão Principal (MVP 1 profissional ativo):**
  - Usuário Proprietário autenticado no painel local.
  - Subdomínio de exemplo: `teste` (URL pública: `http://localhost:4200/s/teste`).
- **URL Alvo:**
  - `http://localhost:4200/painel/disponibilidade`

---

## 2. Cenário A: Clareza da Tela, Cabeçalho, Fontes e Navegação

### URL Alvo
`http://localhost:4200/painel/disponibilidade`

### Passo a Passo Visual
1. Acesse `http://localhost:4200/painel/disponibilidade` com a sessão de proprietário ativa.
2. Observe o topo da área de conteúdo:
   - Deve haver o texto explicativo: *"Defina os dias e horários em que você atende. Suas clientes só conseguem agendar dentro desses horários."*
3. Verifique o seletor de profissional:
   - Se o salão tiver apenas **1 profissional ativo**, o select **"Profissional"** **não deve aparecer**.
4. Observe os 7 cartões dos dias da semana (`Domingo` até `Sábado`):
   - Confira que `"Terça-feira"` e `"Sábado"` estão acentuados corretamente.
   - Cada cartão exibe um toggle com rótulo visível **"Aberto"** ou **"Fechado"**.
   - Dias abertos mostram os horários em linha única (ex: `09:00 – 18:00`) com fonte legível (≥ 14px).
   - Dias fechados mostram `"Sem atendimento neste dia"` e **não exibem** o botão `"Copiar para…"`.
5. Verifique o rodapé da tela:
   - A barra fixa com os botões **Cancelar** e **Salvar** está sempre visível no rodapé.
   - Abaixo dela, a barra de navegação inferior do painel (`Agenda`, `Procedimentos`, `Clientes`, `Lembretes`, `Faturamento`) está visível.

### Checklist Visual (Cenário A)
- [ ] Texto explicativo sobre dias e horários de atendimento visível no topo da tela.
- [ ] Com 1 profissional ativo, o select de profissional não aparece.
- [ ] `"Terça-feira"` e `"Sábado"` exibidos com acentuação correta.
- [ ] Toggle exibe rótulo visível `"Aberto"` ou `"Fechado"`.
- [ ] Botão `"Copiar para…"` não aparece em dias fechados.
- [ ] Barra de salvar fixa no rodapé e navegação inferior do painel visíveis.

---

## 3. Cenário B: Edição de Períodos, Restauração ao Religar e Erro por Dia

### Passo a Passo Visual
1. Em um dia aberto (ex: **Terça-feira**), clique em **Editar**.
2. Observe os campos de horário:
   - Devem exibir rótulos visíveis **"Das"** e **"Às"**.
3. Altere o horário final do primeiro período para `12:00`.
4. Clique em **Adicionar período**:
   - Verifique que o segundo período é criado começando após o primeiro (`13:00` às `18:00`), sem gerar sobreposição automática.
5. Teste a restauração ao desligar/religar:
   - Desligue o toggle de **Terça-feira** (muda para **Fechado**).
   - Religue o toggle de **Terça-feira**: os períodos anteriores (`09:00 – 12:00` e `13:00 – 18:00`) devem ser restaurados.
6. Teste validação de erro com nome do dia:
   - Altere o segundo período de **Terça-feira** para `11:00` às `14:00` (sobrepondo o primeiro).
   - Clique em **Salvar** no rodapé.
   - Verifique que aparece a mensagem de erro citando **Terça** e sem usar a palavra `"janela"` (ex: `"Em Terça, os horários se sobrepõem."`), e que o cartão de **Terça-feira** fica destacado com borda de erro.
   - Remova o segundo período ou corrija para `13:00` às `18:00`.

### Checklist Visual (Cenário B)
- [ ] Campos de hora exibem rótulos visíveis `"Das"` e `"Às"`.
- [ ] Adicionar um segundo período após `09:00–12:00` cria `13:00–18:00` sem sobreposição.
- [ ] Desligar e religar um dia restaura os períodos que estavam configurados antes de desligar.
- [ ] Erro de sobreposição ou horário inválido cita o nome do dia, não usa `"janela"` e destaca o cartão do dia com erro.

---

## 4. Cenário C: "Copiar para…" e Destaque nos Cartões

### Passo a Passo Visual
1. Em **Segunda-feira** (aberta), clique em **Copiar para…**.
2. Verifique a abertura do modal *"Copiar horários de Segunda"*:
   - Possui botões de atalho **"Dias úteis"** e **"Todos os dias"**.
   - Possui checkboxes para os demais dias da semana.
3. Selecione **Terça-feira** e **Quarta-feira** (ou clique em **Dias úteis**) e clique em **Aplicar**.
4. Observe o retorno:
   - O modal fecha.
   - Os horários de Terça-feira e Quarta-feira são atualizados com os mesmos períodos de Segunda-feira.
   - Os cartões alterados ficam destacados visualmente.
   - Aparece confirmação visual (banner/toast): `"Horários copiados para Terça e Quarta."` (ou os dias selecionados).

### Checklist Visual (Cenário C)
- [ ] Modal de `"Copiar para…"` exibe atalhos `"Dias úteis"` e `"Todos os dias"` e checkboxes dos dias.
- [ ] Ao aplicar, os horários dos dias escolhidos são atualizados corretamente.
- [ ] Mensagem de retorno indica exatamente quais dias foram alterados e os cartões ficam destacados.

---

## 5. Cenário D: Alterações Não Salvas, Confirmação ao Sair e Salvamento

### Passo a Passo Visual
1. Com alterações pendentes na tela (ex: após copiar ou editar um horário), observe a barra fixa do rodapé:
   - Deve exibir o texto **"Alterações não salvas"**.
   - O botão **Cancelar** deve estar habilitado.
2. Tente navegar para outra tela pela navegação inferior (ex: clicar em **Agenda**):
   - Deve abrir um alerta de confirmação: *"Alterações não salvas"* com opções **Ficar** e **Descartar**.
   - Clique em **Ficar** e confirme que permanece na tela de disponibilidade sem perder as edições.
3. Clique em **Salvar** no rodapé:
   - O indicador `"Alterações não salvas"` desaparece após o salvamento.
   - Aparece feedback de sucesso (toast + mensagem): `"Disponibilidade salva com sucesso."`.
4. (Opcional — Teste de nenhum dia aberto):
   - Desligue todos os 7 dias e observe o banner de aviso: *"Nenhum dia aberto. Sua página pública não mostrará horários para agendamento até você ativar pelo menos um dia."*

### Checklist Visual (Cenário D)
- [ ] Barra fixa indica `"Alterações não salvas"` enquanto há edições pendentes.
- [ ] Tentar sair da tela com alterações pendentes exibe alerta de confirmação.
- [ ] Clicar em **Salvar** persiste as alterações, exibe aviso de sucesso e limpa o indicador de alterações pendentes.
- [ ] Com todos os dias fechados, o aviso sobre a página pública sem horários é exibido.
