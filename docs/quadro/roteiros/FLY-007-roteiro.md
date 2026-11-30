# Roteiro de Teste do Navegador: FLY-007

**Tarefa:** FLY-007 — Dados do salão: formulário de criação mais claro e edição posterior  
**Objetivo:** Validar visualmente o formulário guiado de endereço com busca por CEP, a geração automática e prévia real do "Link do seu salão", o campo "Horário da sua cidade", a edição posterior em Configurações (com confirmações de link/fuso e validação de link em uso), e a exibição formatada com link de mapa na página pública, confirmação e checkout.

---

## 1. Dados & Contas de Teste (Banco Local)

- **Salão Existente (Legado pré-migração no banco local):**
  - ID: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`
  - Nome: `teste`
  - Subdomínio: `teste`
  - Endereço legado: `aaaa` (`cep: null`)
  - URL Pública: `http://localhost:4200/s/teste`
- **Contas de Teste:**
  - **Conta Proprietária (com salão `teste`):** sessão autenticada do dono no painel (`/painel/configuracao`).
  - **Conta Sem Salão (se disponível para onboarding):** usuário autenticado sem salão vinculado para testar `/onboarding`.
- **CEP válido para teste (ViaCEP):** `01001-000` (Praça da Sé, Sé, São Paulo/SP).
- **URLs Alvo:**
  - Onboarding: `http://localhost:4200/onboarding`
  - Configurações: `http://localhost:4200/painel/configuracao`
  - Página Pública: `http://localhost:4200/s/teste`

---

## 2. Cenário A: Retrocompatibilidade de Salão Existente (Legado)

### URL Alvo
`http://localhost:4200/s/teste`

### Passo a Passo Visual
1. Antes de editar o salão `teste`, acesse `http://localhost:4200/s/teste`.
2. Verifique que o endereço legado (`aaaa`) continua sendo exibido normalmente na seção de informações do salão e no cabeçalho público.
3. Confirme que o link **Abrir no mapa** aparece ao lado do endereço e aponta para `https://www.google.com/maps/search/?api=1&query=...`.

### Checklist Visual (Cenário A)
- [ ] Salão existente antes da migration continua exibindo o endereço antigo (`aaaa`) sem erros.
- [ ] O link "Abrir no mapa" é exibido e abre em nova aba.

---

## 3. Cenário B: Onboarding — CEP, Link do Salão e Horário da Cidade

### URL Alvo
`http://localhost:4200/onboarding`

### Passo a Passo Visual
1. Acesse `/onboarding` com uma conta sem salão (ou inspecione o componente compartilhado).
2. No campo **Nome do salão**, digite `Salão da Maria`.
3. Observe o campo **Link do seu salão**:
   - Ele deve ser preenchido automaticamente com `salao-da-maria`.
   - A prévia abaixo do campo deve mostrar `http://localhost:4200/s/salao-da-maria`.
4. Edite o campo **Link do seu salão** manualmente (ex.: digite `salao-maria-2`) e verifique que:
   - É possível digitar hífens (`-`) normalmente.
   - A prévia atualiza em tempo real para `http://localhost:4200/s/salao-maria-2`.
5. No campo **CEP**, digite `01001000` (a máscara deve formatar para `01001-000`).
6. Aguarde a consulta automática ao ViaCEP e verifique que **Rua / Avenida**, **Bairro**, **Cidade** e **UF** são preenchidos automaticamente.
7. Preencha **Número** (ex.: `100`) e **Complemento** (ex.: `Sala 2`).
8. Observe o campo **Horário da sua cidade**:
   - Exibe o texto de apoio *"Usado para mostrar os horários certos às suas clientes."*.
   - Ao abrir o seletor, o popover é legível (sem `action-sheet` escuro ilegível).

### Checklist Visual (Cenário B)
- [ ] Digitar `Salão da Maria` no nome sugere `salao-da-maria` no campo "Link do seu salão".
- [ ] A prévia exibe a URL real (`http://localhost:4200/s/...`) e atualiza em tempo real.
- [ ] É possível digitar hífens no campo de link sem serem apagados.
- [ ] Digitar o CEP `01001000` formata para `01001-000` e preenche rua, bairro, cidade e UF automaticamente.
- [ ] Campos de número e complemento permitem preenchimento, e os campos de endereço continuam editáveis.
- [ ] O campo "Horário da sua cidade" tem texto de apoio e seletor legível.

---

## 4. Cenário C: Edição em Configurações + Validações

### URL Alvo
`http://localhost:4200/painel/configuracao`

### Passo a Passo Visual
1. Acesse `http://localhost:4200/painel/configuracao` autenticado como dono do salão `teste`.
2. Localize o card **Dados do salão**.
3. Preencha **CEP** com `01001000`, informe **Número** `123` e **Complemento** `Conjunto 4`, e altere o **Nome do salão** para `Salão Teste Editado`.
4. Clique em **Salvar dados do salão** (sem alterar o link nem o fuso horário).
   - Deve salvar diretamente sem modal de confirmação e exibir `"Dados do salão salvos com sucesso."`.
5. Agora altere o campo **Link do seu salão** para um valor diferente (ex.: `salao-teste-novo`) e clique em **Salvar dados do salão**.
   - Deve abrir um diálogo de confirmação avisando que o link antigo deixa de funcionar imediatamente.
   - Clique em **Cancelar** e confirme que nada foi salvo.
6. Altere também o **Horário da sua cidade** (ex.: para `Manaus`) e clique em **Salvar dados do salão**.
   - O diálogo de confirmação deve explicar também o efeito sobre os horários já configurados.
7. (Opcional — teste de conflito) Tente salvar um link já usado por outro salão no banco e verifique a mensagem amigável `"Este link já está em uso."`.

### Checklist Visual (Cenário C)
- [ ] Card "Dados do salão" aparece em Configurações com nome, WhatsApp, endereço estruturado, fuso e link.
- [ ] Salvar sem alterar link ou fuso salva imediatamente com mensagem de sucesso.
- [ ] Alterar o link pede confirmação e avisa que o link antigo deixa de funcionar.
- [ ] Alterar o fuso pede confirmação e explica o efeito sobre os horários já configurados.
- [ ] Tentar usar um link já existente exibe a mensagem `"Este link já está em uso."`.

---

## 5. Cenário D: Exibição na Página Pública, Confirmação e Checkout

### URL Alvo
`http://localhost:4200/s/teste` (ou o novo link caso tenha alterado no Cenário C)

### Passo a Passo Visual
1. Acesse a página pública do salão editado.
2. Verifique na seção de informações do salão que o endereço aparece formatado (`Praça da Sé, 123, Conjunto 4 · Sé · São Paulo/SP`) com o link **Abrir no mapa**.
3. Selecione um procedimento e um horário para avançar até a tela **Confirme seu agendamento**.
4. Na linha **Local**, verifique o endereço formatado e o link **Abrir no mapa**.
5. Caso o procedimento tenha pagamento online, avance para o **Checkout** e verifique no cabeçalho do resumo que o endereço formatado e o link **Abrir no mapa** também estão visíveis.

### Checklist Visual (Cenário D)
- [ ] Página pública exibe o endereço atualizado e formatado (`Rua, Número, Complemento · Bairro · Cidade/UF`) e link "Abrir no mapa".
- [ ] Tela de confirmação exibe o endereço formatado e link "Abrir no mapa".
- [ ] Tela de checkout exibe o endereço formatado e link "Abrir no mapa".
