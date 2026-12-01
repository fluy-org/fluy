# Roteiro de Teste Visual — FLY-010 · Login, convite e rotas: telas em português e sem becos sem saída

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local) para testar convite com sessão ativa e rotas dentro de `/painel`.
- **Link de convite (para testar formulário de criação de conta):** URL `/convite?__clerk_ticket=<TICKET>` gerada pelo convite do Clerk local. Caso não haja ticket válido no momento, usar `http://localhost:4200/convite?__clerk_ticket=teste` para validar a tela de erro e `http://localhost:4200/convite` para validar o estado sem convite.

## 2. URLs Alvo

- **Login:** `http://localhost:4200/login`
- **Convite:** `http://localhost:4200/convite` e `http://localhost:4200/convite?__clerk_ticket=<TICKET>`
- **Concluir cadastro:** `http://localhost:4200/concluir-cadastro`
- **Rotas removidas / coringa:**
  - `http://localhost:4200/tabs/tab1`
  - `http://localhost:4200/clientes`
  - `http://localhost:4200/url-inexistente-fora`
  - `http://localhost:4200/painel/url-inexistente-dentro`

## 3. Passo a Passo Visual

### Cenário A — Login em português e recuperação de erro
1. Com a sessão **deslogada**, acesse `http://localhost:4200/login`.
2. Confirme que o texto acima do formulário exibe `Entre para gerenciar seu salão.` (com acento correto).
3. Confirme que o formulário embutido de login está em **português** (ex.: textos como `Entrar`, `Continuar`, `Endereço de e-mail`, sem `Sign in` ou `Continue`).
4. *(Simulação de falha na consulta de conta)* Caso `GET /usuarios/eu` retorne erro diferente de 404 após autenticar, confirme que a tela exibe a mensagem de erro junto com os botões **Tentar novamente** e **Sair** (clicando em **Sair**, o formulário de login volta a ser exibido).

### Cenário B — Convite com sessão ativa, validação no submit e mostrar senha
1. Com uma conta **já autenticada** no navegador, acesse `http://localhost:4200/convite?__clerk_ticket=ticket-teste`.
2. Confirme que a tela exibe `Você já está conectado` e o botão **Sair e usar este convite**.
3. Clique em **Sair e usar este convite**: confirme que a sessão é encerrada e o sistema permanece na rota `/convite?__clerk_ticket=ticket-teste` tentando validar o ticket (sem redirecionar para `/login`).
4. Com um ticket válido na URL (`/convite?__clerk_ticket=<TICKET>`), confirme que o formulário **Crie sua conta** aparece e o botão **Criar conta** está **habilitado** mesmo com os campos vazios.
5. Sem preencher **Nome**, **Sobrenome** e **Senha**, clique em **Criar conta**: confirme que os erros de validação aparecem abaixo dos campos (`Informe um nome válido.`, `Informe um sobrenome válido.` e a ajuda da senha em vermelho).
6. Preencha uma senha no campo **Senha** e clique no ícone de olho ao lado direito (`ion-input-password-toggle`): confirme que a senha alterna entre oculta e visível.

### Cenário C — Concluir cadastro (acentuação e ausência de jargão)
1. Em caso de erro na tela `/concluir-cadastro` (como `422 perfil_incompleto`, `409 conflito_email`, `403` ou falha temporária), confirme que:
   - Todos os textos possuem acentuação correta (`já`, `primário`, `são`, `Não foi possível`, `conexão`).
   - Nenhuma mensagem menciona a palavra `Clerk`.
   - No caso de `perfil_incompleto`, a tela exibe a explicação do que falta e o botão **Sair e entrar novamente**.

### Cenário D — Rotas removidas e rotas coringa (`**`)
1. Deslogada ou logada, acesse `http://localhost:4200/tabs/tab1`: confirme que a página demo não existe mais e redireciona para `/login` (ou `/painel/agenda` se já autenticada via redirecionamento do login).
2. Acesse `http://localhost:4200/clientes`: confirme que não abre mais uma página solta fora do layout nem gera tela em branco; redireciona para `/login` pela rota coringa.
3. Acesse `http://localhost:4200/url-inexistente-fora`: confirme que não fica tela em branco e redireciona para `/login`.
4. Com a usuária **autenticada e com salão**, acesse `http://localhost:4200/painel/url-inexistente-dentro`: confirme que não fica tela em branco e redireciona para `/painel/agenda`.

## 4. Checklist de Validação Visual

- [ ] O formulário embutido de login está em português (`@clerk/localizations` `ptBR`).
- [ ] Nenhum texto do fluxo de entrada (`login`, `convite`, `concluir-cadastro`) tem acento faltando ou cita `Clerk`.
- [ ] Convite aberto com sessão ativa exibe o botão **Sair e usar este convite** e permanece na mesma URL após sair.
- [ ] Falha de `GET /usuarios/eu` no login exibe **Tentar novamente** e **Sair**.
- [ ] Na tela de convite, clicar em **Criar conta** com campos vazios destaca os campos inválidos.
- [ ] O campo **Senha** do convite possui o botão de mostrar/ocultar senha funcionando.
- [ ] As rotas `/tabs/tab1` e `/clientes` não existem mais.
- [ ] URLs inexistentes fora e dentro do painel não deixam tela em branco (redirecionam para `/login` e `/painel/agenda`).
