# Roteiro de Teste Visual — FLY-011 · Procedimentos: duração em horas, valores em reais e sinal compreensível

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local) para acessar a gestão de procedimentos.

## 2. URL Alvo

- **Lista de procedimentos:** `http://localhost:4200/painel/procedimentos`

## 3. Passo a Passo Visual

### Cenário A — Lista sem paginação fictícia, sem Categoria e com formatação correta
1. Acesse `http://localhost:4200/painel/procedimentos` autenticado no salão.
2. Na tabela desktop (e em viewport mobile `< 900px`):
   - Confirme que **não existe** a coluna **Categoria** nem o texto `"Sem categoria"`.
   - Confirme que **não existe** paginação fictícia (`Anterior`, `1`, `Proxima`, `10 por pagina`, `Pagina 1 de 1`).
   - Confirme que as durações aparecem formatadas (ex.: `2h30`, `1h`, `45 min`) e os preços aparecem no padrão `R$ 49,90`.
   - No mobile (`<= 430px`), confirme que o seletor de filtro de status tem tamanho de fonte legível (`14px`).
   - Caso não haja procedimentos (ou filtrando para vazio), confirme que o texto de estado vazio possui acentuação correta (`catálogo`, `aparecerá`, `você`, `serviço`).

### Cenário B — Validação inline em pt-BR e rolagem para o primeiro erro
1. Clique em **Novo procedimento**.
2. Confirme que o campo de orientações exibe o texto de apoio: `"A cliente vê este texto ao confirmar o agendamento."`
3. Confirme que a instrução de imagem exibe `"JPEG, PNG ou WebP de até 5 MB."` (sem `"MiB"`).
4. Sem preencher nenhum campo, clique em **Salvar procedimento**.
5. Confirme que:
   - Nenhuma mensagem em inglês (como `Invalid input: expected number, received null`) aparece.
   - Os erros aparecem logo abaixo de cada campo inválido (`Nome`, `Duração`, `Preço`, `Valor do sinal`).
   - A tela rola automaticamente até o primeiro campo inválido (`Nome`).

### Cenário C — Duração em horas/minutos, máscara BRL e sinal percentual
1. Preencha **Nome**: `"Mechas completas"`.
2. Em **Duração**, selecione **Horas** = `2 h` e **Minutos** = `30 min`.
3. Em **Preço**, digite `4990` (ou `49,90`):
   - Confirme que o campo exibe prefixo `R$` e o valor formatado `49,90`.
   - Teste apagar com Backspace até `0,00` e apagar mais uma vez para confirmar que o campo limpa para vazio (não fica preso em `0,00`).
   - Digite novamente `10000` (`100,00`).
4. Em **Tipo do sinal**, selecione **Percentual**:
   - Confirme que o rótulo muda para **Percentual do sinal**, com sufixo `%`, placeholder `30` e explicação `"Valor que a cliente paga para garantir o horário. Use 0 para não cobrar sinal."`.
   - Digite `12.5` ou `150` e tente salvar: confirme o erro de percentual inteiro de 1 a 100.
   - Digite `30`: confirme que aparece ao lado `= R$ 30,00`.
5. Pressione **Enter** (ou clique em **Salvar procedimento**):
   - Confirme que o modal fecha e aparece o toast `"Procedimento salvo"`.
   - Confirme na lista que `"Mechas completas"` exibe duração `2h30` e preço `R$ 100,00`.

### Cenário D — Preço zero desabilita sinal
1. Clique em **Novo procedimento** (ou **Editar** em um procedimento).
2. Digite `0` no campo **Preço** (`0,00`).
3. Confirme que o campo de sinal fica **desabilitado** e exibe a explicação `"Procedimento gratuito: não há cobrança de sinal."`.

### Cenário E — Desativar e reativar com confirmação e toast
1. Na lista, clique em **Desativar** em um procedimento ativo.
2. Confirme que abre um alerta pedindo confirmação com a mensagem `"Ele deixará de aparecer na sua página de agendamento."`.
3. Clique em **Desativar** no alerta: confirme o toast `"Procedimento desativado"` e a mudança do badge para `Inativo`.
4. Clique em **Reativar**: confirme o toast `"Procedimento reativado"` e o retorno do badge para `Ativo`.

## 4. Checklist de Validação Visual

- [ ] A dona cadastra um procedimento de 2h30 selecionando horas e minutos (sem digitar 150), e a lista mostra `2h30`.
- [ ] O campo de preço tem prefixo `R$`, máscara BRL enquanto digita (`49,90`), permite limpar via Backspace e a lista mostra `R$ 49,90`.
- [ ] Com sinal percentual, o campo mostra `%`, aceita só inteiros de 1 a 100 e exibe o equivalente em reais (`= R$ ...`).
- [ ] Com preço `0,00`, o sinal fica desabilitado com explicação.
- [ ] Salvar com campos vazios mostra mensagens em pt-BR nos próprios campos e rola até o primeiro campo inválido.
- [ ] Pressionar Enter dentro do formulário submete o cadastro.
- [ ] A lista não tem paginação fictícia, coluna de categoria nem texto sem acento ou `"MiB"`.
- [ ] Desativar pede confirmação e salvar, desativar ou reativar exibem toast de sucesso.
