# Roteiro de Teste Visual — FLY-014 · Clientes, notas e lembretes

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Cliente existente no banco local:**
  - Nome: `Rudney cliente`
  - WhatsApp: `+5511999999999` (no campo WhatsApp digitar `11999999999`)
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local).

## 2. URLs Alvo

- **Lista de clientes:** `http://localhost:4200/painel/clientes`
- **Aba de lembretes:** `http://localhost:4200/painel/lembretes`

## 3. Passo a Passo Visual

### Cenário A — Lista de clientes estável, filtros visíveis e estado vazio
1. Acesse `http://localhost:4200/painel/clientes`.
2. Verifique os filtros **Segmento**, **Status** (`Ativas`, `Inativas`, `Todas`) e **Ordenação**: todos devem estar visíveis diretamente na tela (sem `<details>` oculto) com fonte legível (≥ 14px).
3. Digite letra por letra no campo de busca (ex.: `R`, `u`, `d`). Confirme que a lista **não some** nem é substituída por "Carregando clientes..."; aparece apenas uma barra de progresso discreta no topo enquanto atualiza.
4. Digite um termo sem resultado (ex.: `zzzzzz`) e confirme a mensagem feminina: `Nenhuma cliente encontrada para esta pesquisa.`.
5. Limpe a busca. Caso teste em um salão sem clientes, confirme o estado vazio com o texto `"Suas clientes aparecem aqui quando agendam pelo seu link ou quando você as cadastra."` e o botão **Cadastrar cliente**.

### Cenário B — Cadastro, WhatsApp duplicado (ativa e inativa) e redirecionamento
1. Em `http://localhost:4200/painel/clientes`, clique em **+ Cadastrar cliente**.
2. Confirme que o título é **Nova cliente** e os placeholders estão no feminino (`Nome da cliente`, `Informações relevantes sobre a cliente`).
3. Preencha **Nome** (ex.: `Ana Duplicada`) e **WhatsApp** com o número de `Rudney cliente` (`11999999999`), e clique em **Salvar cliente**.
4. Confirme que o formulário exibe o aviso `Esta cliente já está cadastrada.` com o botão **Abrir ficha**.
5. Clique em **Abrir ficha** e confirme que abre a ficha de `Rudney cliente`.
6. Na ficha, teste **Inativar** -> confirme -> observe o toast `Cliente inativada.` e o aviso `Reative a cliente para editar ou agendar.`.
7. Volte para `http://localhost:4200/painel/clientes`, clique em **+ Cadastrar cliente**, tente cadastrar novamente o WhatsApp `11999999999`.
8. Confirme que o aviso exibe `Esta cliente já está cadastrada (inativa).` com os botões **Abrir ficha** e **Reativar**. Clique em **Reativar**, confirme o toast `Cliente reativada.` e a abertura da ficha.
9. Volte para `http://localhost:4200/painel/clientes`, clique em **+ Cadastrar cliente** e crie uma cliente nova com WhatsApp inédito (ex.: `11988887777`). Confirme o toast `Cliente cadastrada.` e o redirecionamento automático para a ficha da nova cliente.

### Cenário C — Ficha da cliente (cabeçalho, WhatsApp, métricas, histórico e galerias)
1. Na ficha da cliente, confirme que o cabeçalho usa o padrão do painel (`app-header`) com o **nome da cliente** no título, botão de voltar e barra de navegação inferior (`app-navegacao-painel`).
2. Clique no número de **WhatsApp** da cliente e confirme que é um link `https://wa.me/...` que abre em nova aba.
3. Na seção **Métricas**, confirme que o rótulo é **Faltas** (e não `No-shows`).
4. Na seção **Histórico de agendamentos** (em cliente com > 1 página de agendamentos), confirme que o carregamento adicional usa o botão **Ver mais** (e não rolagem infinita).
5. Nas seções de galerias vazias, confirme os textos explicativos:
   - `As fotos que a cliente envia ao agendar aparecem aqui.`
   - `Os anexos que você adiciona num atendimento aparecem aqui.`
6. Clique em **Editar**, altere o nome ou observações e salve. Confirme o toast `Cliente atualizada.`.

### Cenário D — Lembretes (atalhos de data, mensagem amigável e Desfazer)
1. Na ficha da cliente (seção **Lembretes**), clique em **Adicionar lembrete**.
2. Preencha apenas o texto e clique em **Salvar lembrete** sem escolher data. Confirme a mensagem amigável: `Escolha a data do lembrete.`.
3. Clique no chip **Em 1 semana** e confirme que a data de 7 dias à frente é preenchida. Clique em **Em 1 mês** e confirme a data de 1 mês à frente. Clique em **Escolher data** e confirme que o seletor manual fica visível.
4. Salve o lembrete.
5. Na lista de lembretes, clique em **Concluir** no lembrete criado.
6. Confirme que o lembrete sai da lista e aparece o toast `Lembrete concluído` com o botão **Desfazer**.
7. Clique em **Desfazer** no toast e confirme que o lembrete reaparece na lista ativa.

## 4. Checklist de Validação Visual

- [ ] Digitar na busca de clientes não faz a lista sumir nem piscar; barra de progresso discreta aparece no topo.
- [ ] Filtros de Segmento, Status (`Ativas`/`Inativas`/`Todas`) e Ordenação estão visíveis diretamente com fonte ≥ 14px.
- [ ] Criar uma nova cliente exibe toast `Cliente cadastrada.` e abre a ficha dela.
- [ ] Tentar cadastrar um WhatsApp já existente exibe `Esta cliente já está cadastrada` com **Abrir ficha** (e **Reativar** se estiver inativa).
- [ ] A ficha usa o cabeçalho padrão com o nome da cliente e exibe a navegação do painel.
- [ ] O WhatsApp na ficha é um link clicável `wa.me`.
- [ ] A métrica exibe **Faltas** (sem `No-shows`) e nenhum texto mistura gênero.
- [ ] O histórico de agendamentos pagina com **Ver mais** e as galerias vazias têm textos explicativos.
- [ ] O formulário de lembretes tem os atalhos **Em 1 semana**, **Em 1 mês**, **Escolher data** e erro `Escolha a data do lembrete.`.
- [ ] Concluir um lembrete exibe o toast com **Desfazer** e clicar em **Desfazer** reabre o lembrete na lista.
