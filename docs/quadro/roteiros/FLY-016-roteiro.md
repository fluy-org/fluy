# Roteiro de Teste Visual — FLY-016 · Detalhe do agendamento reorganizado, ações em primeiro plano

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Cliente existente no banco local:**
  - Nome: `Rudney cliente`
  - WhatsApp: `+5511999999999`
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local).
- **Pré-requisito de dados:** pelo menos 1 agendamento `agendado` (preferencialmente com sinal ou valor pendente), 1 agendamento `reservado` (se disponível), e agendamentos em estados terminais (`concluido`, `cancelado`, `falta`).

## 2. URLs Alvo

- **Agenda do salão:** `http://localhost:4200/painel/agenda`
- **Detalhe do agendamento:** `http://localhost:4200/painel/agenda/:id`
- **Ficha da cliente:** `http://localhost:4200/painel/clientes/:id`

## 3. Passo a Passo Visual

### Cenário A — Resumo único, cabeçalho padrão e ações em primeiro plano (mobile)
1. Acesse `http://localhost:4200/painel/agenda` em viewport mobile (ex.: 390×844) e abra um agendamento no estado `Agendado`.
2. Confirme que:
   - O cabeçalho usa o padrão `app-header` com título **Agendamento** e botão voltar.
   - Há um único card de resumo no topo com data por extenso, hora, selo de estado, cliente, procedimento e duração **uma única vez** (sem repetição de duração).
   - Na seção do cliente, há os botões **WhatsApp** (link `wa.me`) e **Ver ficha**.
   - Os valores aparecem resumidos (ex.: `R$ X a receber de R$ Y`) e expandem ao tocar para exibir Total, Sinal, Pago e Pendente.
   - No rodapé fixo (`ion-footer`), o botão **Concluir atendimento** e o botão **Mais ações** estão visíveis sem precisar rolar a página.
3. Toque em **Ver ficha**, depois use o botão voltar do cabeçalho/navegador e confirme que retorna ao **detalhe do agendamento** (e não pula para a agenda).
4. Toque em **Mais ações** e confirme que o action sheet exibe **Remarcar**, **Não compareceu** (quando disponível) e **Cancelar agendamento**.

### Cenário B — Abas, referências vazias, confirmação de anexo e ampliação de imagem
1. No detalhe do agendamento sem imagens de referência enviadas pela cliente, confirme na aba **Fotos (N)** que o card **Imagens de referência** não aparece.
2. Em **Anexos internos**, adicione uma imagem (até 3) e toque na miniatura para confirmar que ela abre ampliada em tela cheia com botão de fechar.
3. Se houver imagens de referência, toque em uma miniatura e confirme que também abre ampliada em tela cheia.
4. Toque no botão de lixeira de um anexo interno e confirme que aparece um alerta de confirmação (**Cancelar** / **Remover**) antes de excluir.
5. Alterne para a aba **Notas e lembretes** e confirme que os blocos têm espaçamento uniforme e permitem gerenciar notas e lembretes.

### Cenário C — Modais de conclusão e cancelamento
1. Toque em **Concluir atendimento**:
   - Confirme que o seletor de forma de pagamento pergunta `Como recebeu os R$ X restantes?` com o valor pendente exato.
   - Confirme que a seção de anexos está recolhida por padrão sob **Adicionar fotos do resultado (opcional)**.
2. Feche e abra **Mais ações → Cancelar agendamento**:
   - Se o agendamento tiver valor pago (`valor_pago > 0`), confirme o aviso: `O cancelamento não pode ser desfeito. O valor já pago (R$ X) fica registrado como retido; a devolução, se houver, é combinada com a cliente.`
   - Se `valor_pago === 0`, confirme o aviso de cancelamento irreversível e notificação à cliente.

### Cenário D — Estados reservado e terminais (desfecho e valores)
1. Abra um agendamento `Reservado` e confirme o card de prazo: `Aguardando a cliente pagar o sinal · expira em X min`.
2. Abra um agendamento `Concluído` e confirme o card **Desfecho** (ex.: `Concluído em DD/MM às HH:mm · ...`) sem a frase "Este estado não permite nenhuma ação." e sem barra de ações no rodapé.
3. Abra um agendamento `Cancelado` ou `Falta`:
   - Confirme o card **Desfecho** com autor/motivo/sinal retido conforme o caso.
   - Confirme que nem no detalhe nem no card da agenda aparece valor **A receber** ou **Pendente**.

## 4. Checklist de Validação Visual

- [ ] No celular, a ação principal está visível sem rolar, em qualquer estado.
- [ ] A duração aparece uma única vez.
- [ ] O WhatsApp da cliente abre a conversa.
- [ ] O card de referências vazio não aparece.
- [ ] Os blocos têm espaçamento uniforme.
- [ ] Agendamentos encerrados mostram o desfecho, nunca "Este estado não permite nenhuma ação."
- [ ] Agendamentos reservados mostram o prazo do pagamento.
- [ ] Cancelados e faltas não mostram valor "a receber".
- [ ] O modal de cancelamento explica o que acontece com o valor pago.
- [ ] Remover anexo pede confirmação.
- [ ] As imagens abrem ampliadas.
- [ ] Voltar da ficha da cliente retorna ao agendamento.
