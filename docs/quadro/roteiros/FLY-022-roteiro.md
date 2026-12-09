# Roteiro de Teste Visual — FLY-022 · Linguagem, mensagens de erro e datas no fuso do salão

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`), preferencialmente com fuso diferente do dispositivo em algum teste (ex.: `America/Manaus` ou `America/Noronha`) para validar exibição no fuso do salão.
- **Cliente existente no banco local:**
  - Nome: `Rudney cliente`
  - WhatsApp: `+5511999999999`
- **Conta de proprietário:** sessão autenticada no painel do salão.

## 2. URLs Alvo

- **Configurações do salão:** `http://localhost:4200/painel/configuracao`
- **Procedimentos:** `http://localhost:4200/painel/procedimentos`
- **Clientes:** `http://localhost:4200/painel/clientes`
- **Disponibilidade:** `http://localhost:4200/painel/disponibilidade`
- **Novo agendamento:** `http://localhost:4200/painel/agenda/novo`
- **Faturamento:** `http://localhost:4200/painel/faturamento`
- **Página pública da cliente:** `http://teste.localhost:4200/`

## 3. Passo a Passo Visual

### Cenário A — Validação em português nos campos dos formulários
1. Acesse `http://localhost:4200/painel/procedimentos`, clique em **Novo procedimento** e clique em **Salvar** com os campos obrigatórios vazios.
   - Confirme que todas as mensagens aparecem em português do Brasil, abaixo de cada campo correspondente, e a tela rola até o primeiro campo inválido.
2. Acesse `http://localhost:4200/painel/clientes`, clique em **Nova cliente** e envie o formulário vazio.
   - Confirme que os campos **Nome** e **WhatsApp** exibem erro em português diretamente abaixo de cada campo.
3. Acesse `http://localhost:4200/painel/configuracao`:
   - Limpe **Chave Pix** e **Nome do recebedor** e clique em **Salvar recebimento**.
   - Confirme que os erros aparecem em português nos próprios campos, sem mensagens em inglês (`Too small`, `Invalid input`).
   - Limpe um campo numérico de regras (ex.: **Intervalo entre horários**) e clique em **Salvar configurações**. Confirme a mensagem em português no próprio campo.
4. Acesse `http://localhost:4200/painel/disponibilidade`, deixe um dia com início maior que o fim e clique em **Salvar**.
   - Confirme que o card do dia com erro é destacado, expandido e a tela rola até ele.

### Cenário B — Erro 500 e erro de rede amigáveis
1. Simule uma falha 500 na API (ou desligue o backend para simular erro de conexão) ao salvar uma configuração ou carregar uma tela.
2. Confirme que:
   - Em erro 500, a tela exibe `"Algo deu errado do nosso lado. Tente novamente em instantes."` (nunca `"Internal Server Error"`).
   - Em erro de rede, exibe `"Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."`.

### Cenário C — Vocabulário e ausência de jargão técnico
1. Percorra **Agenda**, **Detalhe do agendamento**, **Clientes (ficha)**, **Faturamento**, **Disponibilidade** e **Configurações**.
2. Confirme que não aparecem em nenhum texto visível: `"No-show"`, `"janela"`, `"override"`, `"YYYY-MM-DD"`, `"DDI"`, `"MiB"`, `"Clerk"` ou `"America/Sao_Paulo"`.
3. Em **Faturamento** e **Configurações**, confirme que o fuso aparece com rótulo legível (ex.: `"Horário de Brasília"`).
4. Ao tentar agendar o mesmo procedimento duas vezes no mesmo dia:
   - Pelo painel do salão: exibe `"A cliente já possui este procedimento agendado neste dia."`.
   - Pela página pública da cliente: exibe `"Você já possui este procedimento agendado neste dia."`.

### Cenário D — Datas no fuso do salão
1. Configure o salão com um fuso horário diferente do horário local do navegador (ou valide o horário esperado).
2. Crie um novo agendamento em `/painel/agenda/novo` e confirme que a mensagem de sucesso mostra data e hora no fuso do salão.
3. Abra a **Central de avisos** (ícone de sino no painel do salão e na página da cliente) e confirme que a data/hora de cada aviso (`criado_em`) é exibida no fuso do salão.

## 4. Checklist de Validação Visual

- [ ] Deixar qualquer campo obrigatório vazio, em qualquer formulário, mostra uma mensagem em pt-BR no próprio campo.
- [ ] Simular um erro 500 mostra uma mensagem amigável (`"Algo deu errado do nosso lado. Tente novamente em instantes."`).
- [ ] Nenhuma tela mostra `"No-show"`, `"janela"`, `"override"`, `"YYYY-MM-DD"`, `"DDI"`, `"Clerk"` ou um identificador de fuso.
- [ ] O glossário de interface existe em `docs/domain/glossario-interface.md`.
- [ ] As datas da mensagem de novo agendamento e da central de avisos respeitam o fuso do salão.
