# Roteiro de Teste Visual — FLY-015 · Novo agendamento pelo salão: calendário da cliente e finalização

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Cliente existente no banco local:**
  - Nome: `Rudney cliente`
  - WhatsApp: `+5511999999999`
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local).
- **Pré-requisito de dados:** pelo menos 1 procedimento ativo cadastrado e janelas de disponibilidade configuradas (opcionalmente um override "sem atendimento" em uma data futura para validar bloqueio).

## 2. URLs Alvo

- **Agenda do salão:** `http://localhost:4200/painel/agenda`
- **Novo agendamento:** `http://localhost:4200/painel/agenda/novo`
- **Ficha da cliente:** `http://localhost:4200/painel/clientes` (selecionar `Rudney cliente`)
- **Página pública da cliente:** `http://localhost:4200/` (no subdomínio `teste`, ex.: `http://teste.localhost:4200/`)

## 3. Passo a Passo Visual

### Cenário A — Novo agendamento a partir da agenda (calendário compartilhado e retorno)
1. Acesse `http://localhost:4200/painel/agenda`.
2. Navegue para um dia futuro usando as setas ou o calendário (ex.: 2 dias à frente).
3. Clique em **Novo agendamento**.
4. Na etapa 1 (**Cliente**), selecione `Rudney cliente`.
5. Na etapa 2 (**Procedimento**), selecione um procedimento ativo.
6. Na etapa 3 (**Data e horário**):
   - Confirme que a data em foco na agenda já chegou pré-selecionada no calendário mensal compartilhado.
   - Confirme que os dias com vagas livres estão destacados em tom lilás/roxo (`dia-livre`), o dia selecionado tem borda e fundo roxo (sem fallback rosa), os dias sem vaga estão clicáveis (sem destaque) e eventual dia com override "sem atendimento" está desabilitado.
   - Confirme que o título dos horários está por extenso (ex.: `Horários para quinta-feira, ...`) e os botões de horário têm 44px de altura.
7. Selecione um horário disponível e observe que o botão **Agendar** muda brevemente para **Verificando horário…** (desabilitado) durante a avaliação e depois exibe o selo verde **Horário disponível**.
8. Clique em **Agendar**.
9. Confirme que:
   - O sistema navega automaticamente para `/painel/agenda?data=<AAAA-MM-DD>` (o dia do agendamento).
   - Aparece o toast de sucesso no topo: `Agendamento criado: <dia>, <DD/MM> às <HH:MM>` no fuso do salão.
   - O card do novo agendamento aparece imediatamente na lista da agenda sem esperar o polling.
10. Clique em **Novo agendamento** novamente e confirme que não há nenhuma mensagem antiga de agendamento criado.

### Cenário B — Encaixe fora da janela e horário indisponível
1. Em `http://localhost:4200/painel/agenda/novo`, selecione cliente, procedimento e uma data.
2. Clique em **Outro horário (encaixe)** (que começa recolhido por padrão) para expandir o campo de hora.
3. Digite um horário fora da janela de atendimento (ex.: `23:00` ou `06:00`) ou em um dia sem vagas.
4. Observe o selo amarelo **Requer confirmação** (ou vermelho **Horário indisponível** se houver conflito/bloqueio, distinto de **Requer confirmação**).
5. Com um horário que exija confirmação, clique em **Agendar** e confirme que abre um alerta (`ion-alert`) sobre a tela com **Confirmar encaixe**, **Voltar** e **Confirmar e agendar** (sem precisar rolar a página).
6. Confirme o encaixe e valide o retorno para a agenda do dia com toast de sucesso.

### Cenário C — Novo agendamento a partir da ficha da cliente
1. Acesse `http://localhost:4200/painel/clientes` e abra a ficha de `Rudney cliente`.
2. Clique no atalho para criar novo agendamento.
3. Preencha procedimento, data e horário e clique em **Agendar**.
4. Confirme que, após criar, o sistema retorna para a **ficha da cliente** (e não para a agenda) com o toast de sucesso.

### Cenário D — Remarcação com o mesmo calendário compartilhado
1. Na agenda, abra o detalhe de um agendamento ativo (`Agendado`).
2. Clique em **Remarcar**.
3. Confirme que o modal de remarcação exibe o mesmo calendário mensal compartilhado (com dias livres destacados, dias passados e dias com override "sem atendimento" bloqueados, e área recolhível **Outro horário (encaixe)**).
4. Escolha uma nova data e horário, aguarde a verificação (**Verificando horário…**) e clique em **Remarcar** (se for encaixe, confirme no alerta sobre a tela).

### Cenário E — Regressão da página pública da cliente
1. Acesse a página pública do salão `teste` e selecione um procedimento.
2. Confirme que no calendário da cliente os dias com vaga ficam bem visíveis (sem opacidade apagada), o dia selecionado usa o tema roxo, e os dias sem vaga continuam desabilitados e não clicáveis.

## 4. Checklist de Validação Visual

- [ ] O novo agendamento e a remarcação usam o mesmo componente de calendário da página da cliente.
- [ ] No calendário do salão, os dias com vaga ficam destacados e os dias sem vaga continuam clicáveis (apenas dias com override "sem atendimento" ficam desabilitados).
- [ ] A opção **Outro horário (encaixe)** começa recolhida e permite informar horário personalizado ao expandir.
- [ ] O dia selecionado no calendário usa o tema roxo (sem fallback rosa) e dias livres da cliente não ficam apagados.
- [ ] Na página da cliente, os dias sem vaga continuam desabilitados.
- [ ] Depois de **Agendar**, o usuário volta à agenda do dia do agendamento (ou à ficha da cliente, se veio de lá), vê o toast de sucesso no fuso do salão e o card novo aparece imediatamente.
- [ ] Abrir **Novo agendamento** de novo não mostra mensagem antiga.
- [ ] A partir da agenda, a data em foco chega pré-selecionada no formulário.
- [ ] Enquanto o horário é verificado, o botão principal mostra **Verificando horário…** e fica desabilitado.
- [ ] Horário indisponível mostra o selo vermelho **Horário indisponível**, distinto de **Requer confirmação**.
- [ ] A confirmação de encaixe aparece em alerta sobre a tela, sem precisar rolar.
