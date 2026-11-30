# Roteiro de Teste Visual — FLY-008 · Campo de WhatsApp: máscara única e validação brasileira

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Cliente existente para identificação pública:**
  - Nome: `Rudney cliente`
  - WhatsApp: `+5511999999999` (digitar `11999999999` ou colar `+55 11 99999-9999`)
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local).

## 2. URLs Alvo

- **Identificação na página pública:** `http://localhost:4200/s/teste`
- **Cadastro de clientes (painel do salão):** `http://localhost:4200/salao/clientes`
- **Dados do salão (painel / onboarding):** `http://localhost:4200/salao/configuracao` (e `http://localhost:4200/salao/onboarding` se conta nova)

## 3. Passo a Passo Visual

### Cenário A — Identificação da cliente na página pública
1. Acesse `http://localhost:4200/s/teste`.
2. Se já houver cliente identificada na sessão, clique em **Sair** ou **Agendar como outra pessoa** para exibir o formulário **Vamos começar**.
3. Verifique o campo **WhatsApp**: deve exibir o prefixo fixo `+55` à esquerda, placeholder `(11) 99999-9999` e texto de apoio `Com DDD. Ex.: (11) 98765-4321`.
4. Digite `11987654321` tecla por tecla e confirme que o 9º dígito entra normalmente e o texto exibido vira `(11) 98765-4321`.
5. Limpe o campo e digite `5511987654321` tecla por tecla: confirme que ao completar os 13 dígitos o campo exibe `(11) 98765-4321`.
6. Limpe o campo e cole `+55 11 98765-4321`: confirme que não há truncamento e o valor exibido é `(11) 98765-4321`.
7. Teste um número incompleto: apague até sobrar `(11) 9999-999` (9 dígitos), preencha o nome, marque o aceite de privacidade e clique em **Continuar**. Verifique a mensagem de erro clara (`Confira o número: faltam dígitos. Use DDD + número.`), sem mencionar `DDI`.
8. Corrija para `11999999999` (cliente `Rudney cliente`) e clique em **Continuar**. Confirme que a identificação conclui com sucesso e exibe `+55 (11) 99999-9999`.

### Cenário B — Cadastro de cliente pelo salão
1. Acesse `http://localhost:4200/salao/clientes` e clique em **Novo cliente** (ou botão `+`).
2. Verifique que o campo **WhatsApp** usa o mesmo componente com prefixo fixo `+55` e texto de apoio `Com DDD. Ex.: (11) 98765-4321`.
3. Preencha **Nome** (ex.: `Maria Teste`) e tente salvar com WhatsApp incompleto `(11) 9999-999`. Confirme que o formulário recusa e exibe `Confira o número: faltam dígitos. Use DDD + número.`.
4. Cole `+55 11 98765-4321` no campo WhatsApp. Confirme que exibe `(11) 98765-4321` sem cortar dígitos.
5. Clique em **Salvar cliente** e confirme na listagem que o número salvo aparece formatado como `+55 (11) 98765-4321`.

### Cenário C — Dados do salão / Onboarding
1. Acesse `http://localhost:4200/salao/configuracao` (seção de dados do salão) ou `http://localhost:4200/salao/onboarding`.
2. Verifique que o campo **WhatsApp** exibe o prefixo `+55` fora do input e texto de apoio `Com DDD. Ex.: (11) 98765-4321`.
3. Digite `11987654321` e saia do campo (`blur`): confirme que não converte para `+1` nem bloqueia o 9º dígito.
4. Digite `5511987654321` ou cole `+55 11 98765-4321` e confirme que ambos resultam em `(11) 98765-4321` (gravado como `+5511987654321` na requisição).

## 4. Checklist de Validação Visual

- [ ] Os três formulários (página pública, cadastro de cliente e dados do salão/onboarding) exibem o mesmo componente de WhatsApp com `+55` fixo fora do input.
- [ ] Digitar `11987654321` aceita o 9º dígito e exibe `(11) 98765-4321`.
- [ ] Digitar `5511987654321` normaliza para `(11) 98765-4321` e envia `+5511987654321`.
- [ ] Colar `+55 11 98765-4321` não trunca e exibe `(11) 98765-4321`.
- [ ] Número com 8 ou 9 dígitos é recusado com a mensagem `Confira o número: faltam dígitos. Use DDD + número.`.
- [ ] Nenhuma mensagem de erro ou ajuda na interface menciona `DDI`.
