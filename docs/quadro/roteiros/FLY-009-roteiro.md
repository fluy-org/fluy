# Roteiro de Teste do Navegador: FLY-009

**Tarefa:** FLY-009 — Configurações: cadastro de Pix compreensível e regras do salão validadas  
**Objetivo:** Validar visualmente a tela `/painel/configuracao` nos cards de **Recebimento Pix** e **Regras de funcionamento**, garantindo rótulos legíveis, máscaras dinâmicas por tipo de chave, validação por campo em português, resumo mascarado da chave salva, aviso de sucesso (toast + inline) e confirmação ao sair com alterações não salvas.

---

## 1. Dados & Contas de Teste (Banco Local)

- **Salão Existente no banco local:**
  - ID: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`
  - Nome: `teste`
  - Subdomínio: `teste`
- **Conta Proprietária:** sessão autenticada do dono no painel.
- **URL Alvo:** `http://localhost:4200/painel/configuracao`
- **Chaves Pix válidas para teste:**
  - CPF: `52998224725`
  - CNPJ: `11222333000181`
  - E-mail: `contato@salao.com.br`
  - Celular: `11987654321`
  - Chave aleatória: `123e4567-e89b-42d3-a456-426614174000`

---

## 2. Cenário A: Card "Recebimento Pix"

### URL Alvo
`http://localhost:4200/painel/configuracao`

### Passo a Passo Visual
1. Acesse `http://localhost:4200/painel/configuracao`.
2. Localize o card **Recebimento Pix** no topo da página e leia o texto explicativo:
   - Deve exibir: `"Cadastre a chave Pix onde você quer receber os sinais. Com ela, suas clientes pagam o sinal ao agendar e você reduz faltas."`
   - Não deve conter termos como "titularidade" ou "homologação".
3. Abra o seletor **Tipo de chave** e verifique os rótulos legíveis:
   - `CPF`, `CNPJ`, `E-mail`, `Celular`, `Chave aleatória`.
4. Selecione **CPF**:
   - Verifique que o placeholder muda para `000.000.000-00` e o texto de apoio orienta sobre os 11 dígitos.
   - Digite um CPF inválido (ex.: `11111111111`), saia do campo e clique em **Salvar recebimento**.
   - Verifique a mensagem de erro em português abaixo do campo **Chave Pix** (sem mensagens em inglês).
   - Digite o CPF válido `52998224725` e observe a máscara formatando para `529.982.247-25`.
5. Selecione **CNPJ**:
   - Verifique o placeholder `00.000.000/0000-00` e a máscara ao digitar `11222333000181`.
6. Selecione **Celular**:
   - Verifique que o campo muda para o componente de WhatsApp/Celular com máscara `(11) 99999-9999`.
   - Digite `11987654321` e verifique a formatação `(11) 98765-4321`.
7. Selecione **Chave aleatória**, preencha `123e4567-e89b-42d3-a456-426614174000` (ou selecione **CPF** com `52998224725`), preencha **Nome do recebedor** (ex.: `Studio Ana`) e clique em **Salvar recebimento**.
8. Observe o aviso de sucesso (toast no topo + mensagem no formulário) e o banner de status no card exibindo a chave mascarada (ex.: `Pix cadastrado: CPF •••.982.247-••`).

### Checklist Visual (Cenário A)
- [ ] Texto do card Pix está claro, sem jargões ("titularidade" / "homologação").
- [ ] Tipos de chave aparecem como `CPF`, `CNPJ`, `E-mail`, `Celular` e `Chave aleatória`.
- [ ] Cada tipo exibe placeholder, texto de apoio e máscara próprios (e Celular usa `app-campo-whatsapp`).
- [ ] Chaves inválidas (CPF, CNPJ, e-mail, celular, UUID) e campos vazios são recusados com erro em pt-BR abaixo do campo.
- [ ] Salvar exibe aviso de sucesso e mostra o estado `Pix cadastrado: ...` com a chave mascarada.

---

## 3. Cenário B: Card "Regras de funcionamento"

### URL Alvo
`http://localhost:4200/painel/configuracao`

### Passo a Passo Visual
1. Role até **Regras de funcionamento**.
2. Verifique os rótulos e textos de apoio de cada campo numérico:
   - **Intervalo entre horários (minutos)**
   - **Prazo para pagar o sinal (minutos)**
   - **Antecedência mínima (horas)**
   - **Antecedência máxima (dias)**
   - **Tolerância de atraso (minutos)**
3. Limpe o campo **Intervalo entre horários (minutos)** e saia do campo:
   - Deve exibir mensagem de erro em português abaixo do campo (nunca `"Invalid input: expected number, received null"`).
4. Informe `1` ou `999` em **Intervalo entre horários (minutos)**:
   - Deve recusar valores fora de `5` a `120` com mensagem em português abaixo do campo.
5. Preencha valores válidos (ex.: `30`, `15`, `2`, `60`, `15`) e pressione `Enter` dentro de um campo numérico ou clique em **Salvar configurações**:
   - Deve salvar imediatamente com os valores atuais e exibir o aviso de sucesso.

### Checklist Visual (Cenário B)
- [ ] Cada regra tem rótulo e texto de apoio em linguagem simples.
- [ ] Campo vazio ou fora dos limites é recusado com erro em pt-BR abaixo do respectivo campo.
- [ ] Nenhuma mensagem em inglês aparece na tela.
- [ ] Submeter via `Enter` usa o valor digitado no campo, sem depender de `blur`.
- [ ] Salvar exibe aviso de sucesso.

---

## 4. Cenário C: Proteção contra saída com alterações não salvas

### URL Alvo
`http://localhost:4200/painel/configuracao`

### Passo a Passo Visual
1. Altere qualquer campo (ex.: mude **Intervalo entre horários** de `30` para `45` ou edite **Nome do recebedor**) **sem salvar**.
2. Clique no botão de voltar no cabeçalho (`/painel/agenda`) ou navegue para outra rota do painel pelo menu.
3. Confirme que um diálogo de alerta é exibido: `"Alterações não salvas — Você fez alterações que ainda não foram salvas. Deseja sair mesmo assim?"`.
4. Clique em **Ficar** e verifique que permanece em `/painel/configuracao` com a alteração preservada.
5. Repita a navegação e clique em **Sair sem salvar**, confirmando que a navegação ocorre normalmente.

### Checklist Visual (Cenário C)
- [ ] Sair da tela com alterações pendentes pede confirmação.
- [ ] Clicar em "Ficar" cancela a navegação e mantém os dados editados.
- [ ] Clicar em "Sair sem salvar" permite sair da tela.
