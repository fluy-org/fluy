# Roteiro de Teste Visual — FLY-017 · Agenda do dia e central de avisos

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Cliente existente no banco local:**
  - Nome: `Rudney cliente`
  - WhatsApp: `+5511999999999`
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local).
- **Pré-requisito de dados:** pelo menos 1 procedimento ativo cadastrado e alguns agendamentos em diferentes estados (ativos e encerrados) e/ou dias, além de avisos pendentes para o usuário do salão (ex.: gerados por novo agendamento ou cancelamento de cliente).

## 2. URLs Alvo

- **Agenda do salão:** `http://localhost:4200/painel/agenda`
- **Novo agendamento:** `http://localhost:4200/painel/agenda/novo`
- **Detalhe do agendamento:** `http://localhost:4200/painel/agenda/:id`

## 3. Passo a Passo Visual

### Cenário A — Botão flutuante de Novo agendamento e grupo Ativos
1. Acesse `http://localhost:4200/painel/agenda` em um dia com vários agendamentos ativos e/ou encerrados.
2. Confirme que o botão flutuante **Novo agendamento** (`ion-fab`) permanece visível no canto inferior direito sem precisar rolar a página.
3. Navegue para um dia que tenha apenas agendamentos encerrados (`Concluído`, `Cancelado` ou `Falta`) e confirme que o cabeçalho **Ativos · 0** não aparece, exibindo apenas **Encerrados · N**.
4. Nos cards de agendamentos `Cancelado` e `Falta`, confirme que não é exibido o texto **A receber** (exibe apenas **Retido** quando houver valor pago).
5. Clique no botão flutuante **Novo agendamento** em um dia específico (ex.: 2 dias à frente) e confirme que o formulário abre em `/painel/agenda/novo?data=<AAAA-MM-DD>` com a data em foco pré-selecionada.

### Cenário B — Estados vazios por passado, hoje e futuro
1. Navegue para um **dia passado** sem agendamentos e confirme:
   - Exibe o título **Nenhum atendimento neste dia.**
   - Exibe o botão **Novo agendamento** no estado vazio.
2. Navegue para **hoje** (sem agendamentos) e confirme:
   - Exibe o texto **Nenhum atendimento hoje. Compartilhe seu link para receber agendamentos**.
   - Exibe o botão **Novo agendamento** e o atalho **Compartilhar link** (que compartilha ou copia o link público do salão).
3. Navegue para um **dia futuro** sem agendamentos e confirme:
   - Exibe o título **Nenhum atendimento marcado ainda.**
   - Exibe o botão **Novo agendamento**.

### Cenário C — Navegação entre dias e modal do calendário
1. Observe a barra de navegação da agenda:
   - O nome do mês está com a inicial maiúscula (ex.: **Dezembro de 2026**).
   - Existe o botão **Hoje** ao lado do mês (desabilitado quando já está em hoje).
   - Na faixa de 5 dias, o dia atual possui marcação visual própria (borda roxa e ponto indicador quando sem agendamentos) e os dias com agendamentos exibem a quantidade numérica.
2. Avance para um dia futuro e clique em **Hoje** na barra de navegação para confirmar o retorno imediato ao dia atual.
3. Clique no mês/ícone de calendário para abrir o modal do calendário e confirme:
   - O modal exibe o título **Selecionar data**, o botão **Hoje** e o botão de fechar (`X`).
   - O dia selecionado usa a cor roxa do tema (sem fallback rosa).
   - Clicar em **Hoje** no modal seleciona o dia atual e fecha o modal.

### Cenário D — Recarga automática ao voltar do detalhe
1. Na agenda, clique em um agendamento ativo (`Agendado`) para abrir `/painel/agenda/:id`.
2. Conclua, cancele ou remarque o agendamento.
3. Volte para a agenda usando o botão voltar do cabeçalho ou do navegador.
4. Confirme que a lista da agenda é atualizada imediatamente ao entrar na tela (sem esperar 15s de polling e sem trocar a lista por um spinner de carregamento).

### Cenário E — Central de avisos do salão
1. Com avisos pendentes no sino da barra superior do painel do salão, abra a central de avisos.
2. Em um aviso vinculado a um agendamento, clique em **Ver agendamento** e confirme que o painel de avisos fecha e navega para `/painel/agenda/:id`.
3. Volte a abrir a central de avisos e clique em **Marcar como visto** em um item:
   - Confirme que apenas aquele item é removido da lista, sem a lista inteira piscar com indicador de carregamento.
4. Com múltiplos avisos pendentes, clique em **Marcar todos como vistos** e confirme que todos os avisos são limpos e o estado **Nenhum aviso pendente.** é exibido.

## 4. Checklist de Validação Visual

- [ ] O botão de novo agendamento está visível sem rolar, inclusive num dia com muitos agendamentos.
- [ ] O botão de novo agendamento abre o formulário com a data em foco.
- [ ] Os dias passado, hoje e futuro sem agendamentos mostram textos diferentes.
- [ ] Não aparece mais "Ativos · 0" vazio.
- [ ] Existe "Hoje", e o dia atual é identificável na faixa de dias.
- [ ] O dia selecionado usa a cor do tema.
- [ ] Cancelados e faltas não mostram "A receber" no card.
- [ ] Uma ação feita no detalhe aparece na agenda ao voltar, sem esperar o polling.
- [ ] Os avisos do salão abrem o agendamento.
- [ ] Marcar como visto não faz a lista piscar.
- [ ] Existe "Marcar todos como vistos".
