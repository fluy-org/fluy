# Roteiro de Teste Visual — FLY-020 · Retorno visual das ações: aviso de sucesso padronizado em todo o painel

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Cliente existente no banco local:**
  - Nome: `Rudney cliente`
  - WhatsApp: `+5511999999999`
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local).
- **Conta sem salão (para cenário de criação de salão):** usuário autenticado sem salão vinculado (para acessar `/painel/onboarding`).
- **Pré-requisito de dados:**
  - Ao menos 1 procedimento ativo **com período de manutenção configurado** (para testar o lembrete automático após concluir atendimento).
  - Ao menos 2 agendamentos confirmados (`Agendado`) em datas futuras ou no dia atual para testar conclusão, remarcação, falta e cancelamento.

## 2. URLs Alvo

- **Agenda do salão:** `http://localhost:4200/painel/agenda`
- **Novo agendamento:** `http://localhost:4200/painel/agenda/novo`
- **Procedimentos:** `http://localhost:4200/painel/procedimentos`
- **Clientes:** `http://localhost:4200/painel/clientes`
- **Lembretes:** `http://localhost:4200/painel/lembretes`
- **Disponibilidade:** `http://localhost:4200/painel/disponibilidade`
- **Configurações:** `http://localhost:4200/painel/configuracao`
- **Onboarding (conta sem salão):** `http://localhost:4200/painel/onboarding`

## 3. Passo a Passo Visual

### Cenário A — Detalhe do agendamento (concluir, lembrete automático, falta, cancelar, remarcar)
1. Acesse `http://localhost:4200/painel/agenda` e abra o detalhe de um agendamento `Agendado` cujo procedimento tenha período de manutenção configurado e saldo pendente.
2. Role até a seção de ações no final da página e clique em **Concluir atendimento**.
3. Selecione a forma de pagamento (ex.: **Pix**) e confirme a conclusão.
4. Confirme que:
   - O modal fecha, a tela rola automaticamente até o topo (deixando o novo estado `Concluído` e o card de desfecho visíveis sem precisar rolar).
   - Aparece o toast verde no topo: `Atendimento concluído · R$ XX,XX em Pix registrado` (ou `Atendimento concluído` se não houve recebimento na conclusão).
   - Logo após o fechamento do primeiro toast, aparece o toast informativo: `Lembrete de retorno criado para DD/MM`.
5. Em outro agendamento `Agendado`, clique em **Remarcar**, escolha uma nova data e horário e confirme.
6. Confirme que:
   - A tela rola até o topo e aparece o toast `Remarcado para <dia>, <DD/MM> às <HH:MM>` no fuso do salão com o botão **Ver na agenda**.
   - Ao clicar em **Ver na agenda**, o app navega para `/painel/agenda?data=<AAAA-MM-DD>` (o dia da nova data).
7. Em outros agendamentos `Agendado`, teste **Marcar falta** (confirme `Falta registrada · R$ XX,XX de sinal retido` quando houver sinal pago, ou `Falta registrada.`) e **Cancelar agendamento** (confirme `Agendamento cancelado. A cliente foi avisada.`), validando o scroll até o topo em ambos.

### Cenário B — Novo agendamento, procedimentos e clientes
1. Em `http://localhost:4200/painel/agenda/novo`, crie um agendamento e confirme o toast `Agendamento criado: <dia>, <DD/MM> às <HH:MM>`.
2. Em `http://localhost:4200/painel/procedimentos`, crie ou edite um procedimento e salve: confirme o toast `Procedimento salvo`.
3. Na mesma tela, desative um procedimento ativo e confirme o toast `Procedimento desativado. Ele não aparece mais na sua página.`.
4. Em `http://localhost:4200/painel/clientes`, cadastre uma nova cliente e confirme o toast `Cliente cadastrada.`.
5. Na ficha dessa cliente, edite um dado (`Cliente atualizada.`), inative (`Cliente inativada.`) e reative (`Cliente reativada.`), confirmando o toast em cada ação.

### Cenário C — Lembretes e desfazer conclusão
1. Em `http://localhost:4200/painel/lembretes` (ou na seção de lembretes dentro da ficha da cliente / detalhe do agendamento), clique em **Concluir** em um lembrete ativo.
2. Confirme que o item sai da lista ativa e aparece o toast `Lembrete concluído` com o botão **Desfazer**.
3. Clique em **Desfazer** antes do toast sumir e confirme que o lembrete reaparece imediatamente na lista ativa.

### Cenário D — Disponibilidade, configurações e onboarding
1. Em `http://localhost:4200/painel/disponibilidade`, salve os horários da semana e confirme o toast `Disponibilidade salva com sucesso.`. Crie um dia especial e confirme `Dia especial salvo com sucesso.`.
2. Em `http://localhost:4200/painel/configuracao`, salve a chave Pix (`Chave Pix salva`) e salve as regras/configurações (`Configurações salvas`).
3. Com uma conta sem salão em `http://localhost:4200/painel/onboarding`, preencha os dados do salão e clique em criar: confirme a navegação para os primeiros passos com o toast `Salão criado!`.

## 4. Checklist de Validação Visual

- [ ] Todos os toasts aparecem padronizados no topo da tela via `ToastService`, sem sobrepor a barra inferior do painel.
- [ ] Concluir atendimento mostra o valor e forma de pagamento quando recebido, exibe o aviso do lembrete automático quando criado e rola até o topo deixando o estado `Concluído` visível.
- [ ] Remarcar mostra data/hora no fuso do salão e oferece o botão **Ver na agenda** funcionando.
- [ ] Cancelar, marcar falta, novo agendamento, procedimentos (salvar/desativar), clientes (criar/editar/inativar/reativar), disponibilidade, dias especiais, configurações (Pix/regras) e criação de salão exibem os seus respectivos avisos de sucesso.
- [ ] Concluir lembrete exibe o toast com **Desfazer**, e clicar em **Desfazer** reabre o lembrete na lista.
